-- ════════════════════════════════════════════════════════════════════
--  Turnero de Canchas · Esquema completo para Supabase (PostgreSQL)
--  Ejecutar entero en: Supabase → SQL Editor → New query → Run.
--  Es idempotente para el esquema (puede re-ejecutarse); el seed solo
--  inserta datos si las tablas están vacías.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ─────────────── Tablas ───────────────

create table if not exists public.complex (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  address      text not null default '',
  whatsapp     text not null,                         -- solo dígitos, formato internacional
  open_hour    int  not null default 9  check (open_hour between 0 and 23),
  close_hour   int  not null default 24 check (close_hour between 1 and 24),
  deposit_hint text,
  timezone     text not null default 'America/Argentina/Buenos_Aires',
  updated_at   timestamptz not null default now(),
  constraint complex_hours_chk check (close_hour > open_hour)
);

-- Emails con permiso de administrador (deben existir también en Supabase Auth).
create table if not exists public.admins (
  email      text primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.courts (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  football_type  text not null check (football_type in ('F5','F7','F8','F11')),
  surface        text not null check (surface in ('sintetico','natural','cemento','parquet')),
  covered        boolean not null default false,
  price_per_hour numeric(12,2) not null default 0 check (price_per_hour >= 0),
  active         boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now()
);

create table if not exists public.recurring_bookings (
  id          uuid primary key default gen_random_uuid(),
  court_id    uuid not null references public.courts(id) on delete restrict,
  weekday     int  not null check (weekday between 0 and 6),   -- 0 = domingo
  hour        int  not null check (hour between 0 and 23),
  first_name  text not null,
  last_name   text not null,
  whatsapp    text not null,
  start_date  date not null,
  end_date    date,                                              -- null = indefinido
  created_at  timestamptz not null default now(),
  constraint recurring_dates_chk check (end_date is null or end_date >= start_date - 1),
  constraint recurring_weekday_chk check (extract(dow from start_date)::int = weekday)
);

create table if not exists public.recurring_exceptions (
  id           uuid primary key default gen_random_uuid(),
  recurring_id uuid not null references public.recurring_bookings(id) on delete cascade,
  date         date not null,
  created_at   timestamptz not null default now(),
  unique (recurring_id, date)
);

create table if not exists public.bookings (
  id           uuid primary key default gen_random_uuid(),
  court_id     uuid not null references public.courts(id) on delete restrict,
  date         date not null,
  hour         int  not null check (hour between 0 and 23),
  first_name   text not null check (char_length(first_name) between 1 and 60),
  last_name    text not null check (char_length(last_name) between 1 and 60),
  whatsapp     text not null check (whatsapp ~ '^[0-9]{8,15}$'),
  status       text not null default 'pendiente' check (status in ('pendiente','senado','pagado','cancelado')),
  source       text not null default 'web' check (source in ('web','admin')),
  recurring_id uuid references public.recurring_bookings(id) on delete set null,
  notes        text,
  created_at   timestamptz not null default now()
);

-- Cero solapamientos entre reservas puntuales (las canceladas liberan el horario).
create unique index if not exists bookings_no_overlap
  on public.bookings (court_id, date, hour) where status <> 'cancelado';
create index if not exists bookings_date_idx on public.bookings (date);
create index if not exists recurring_court_idx on public.recurring_bookings (court_id, weekday, hour);

-- ─────────────── Funciones de negocio ───────────────

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ¿Hay un turno fijo que ocupa (cancha, fecha, hora)? p_exclude permite ignorar una recurrencia.
create or replace function public.recurring_blocks(p_court uuid, p_date date, p_hour int, p_exclude uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.recurring_bookings r
    where r.court_id = p_court
      and r.hour = p_hour
      and r.weekday = extract(dow from p_date)::int
      and r.start_date <= p_date
      and (r.end_date is null or r.end_date >= p_date)
      and (p_exclude is null or r.id <> p_exclude)
      and not exists (select 1 from public.recurring_exceptions e where e.recurring_id = r.id and e.date = p_date)
  );
$$;

-- Trigger: una reserva no puede pisar un turno fijo (salvo la ocurrencia materializada del propio fijo).
create or replace function public.trg_bookings_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'cancelado' and public.recurring_blocks(new.court_id, new.date, new.hour, new.recurring_id) then
    raise exception 'El turno ya está ocupado por un turno fijo semanal.' using errcode = '23P01';
  end if;
  return new;
end $$;

drop trigger if exists bookings_check on public.bookings;
create trigger bookings_check before insert or update of court_id, date, hour, status
  on public.bookings for each row execute function public.trg_bookings_check();

-- Trigger: un turno fijo no puede chocar con otro fijo ni con reservas futuras en ese día/hora.
create or replace function public.trg_recurring_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.recurring_bookings r
    where r.id <> new.id and r.court_id = new.court_id and r.weekday = new.weekday and r.hour = new.hour
      and (r.end_date is null or r.end_date >= new.start_date)
      and (new.end_date is null or new.end_date >= r.start_date)
  ) then
    raise exception 'Ya existe un turno fijo en esa cancha, día y horario.' using errcode = '23P01';
  end if;
  if tg_op = 'INSERT' and exists (
    select 1 from public.bookings b
    where b.court_id = new.court_id and b.hour = new.hour and b.status <> 'cancelado'
      and b.date >= new.start_date and extract(dow from b.date)::int = new.weekday
      and (b.recurring_id is distinct from new.id)
  ) then
    raise exception 'Hay reservas futuras en ese horario. Cancelalas antes de crear el turno fijo.' using errcode = '23P01';
  end if;
  return new;
end $$;

drop trigger if exists recurring_check on public.recurring_bookings;
create trigger recurring_check before insert or update on public.recurring_bookings
  for each row execute function public.trg_recurring_check();

-- RPC pública: horarios ocupados de un día (sin exponer datos personales).
create or replace function public.get_occupied_slots(p_date date)
returns table (court_id uuid, hour int)
language sql stable security definer set search_path = public as $$
  select b.court_id, b.hour from public.bookings b
   where b.date = p_date and b.status <> 'cancelado'
  union
  select r.court_id, r.hour from public.recurring_bookings r
   where public.recurring_blocks(r.court_id, p_date, r.hour)
     and r.weekday = extract(dow from p_date)::int;
$$;

-- RPC pública: crear reserva web (siempre entra como Pendiente).
create or replace function public.create_public_booking(
  p_court_id uuid, p_date date, p_hour int,
  p_first_name text, p_last_name text, p_whatsapp text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  c   public.complex;
  v_now timestamp;
  v_id uuid;
  v_phone text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
begin
  select * into c from public.complex limit 1;
  v_now := now() at time zone c.timezone;

  if not exists (select 1 from public.courts where id = p_court_id and active) then
    raise exception 'La cancha no está disponible.';
  end if;
  if p_hour < c.open_hour or p_hour >= c.close_hour then
    raise exception 'Horario fuera de la franja de atención.';
  end if;
  if p_date < v_now::date or (p_date = v_now::date and p_hour <= extract(hour from v_now)) then
    raise exception 'Ese horario ya pasó.';
  end if;
  if p_date > v_now::date + 60 then
    raise exception 'Solo se puede reservar con hasta 60 días de anticipación.';
  end if;
  if char_length(trim(p_first_name)) < 2 or char_length(trim(p_last_name)) < 2 then
    raise exception 'Ingresá nombre y apellido.';
  end if;
  if v_phone !~ '^[0-9]{8,15}$' then
    raise exception 'Ingresá un WhatsApp válido.';
  end if;

  insert into public.bookings (court_id, date, hour, first_name, last_name, whatsapp, status, source)
  values (p_court_id, p_date, p_hour, trim(p_first_name), trim(p_last_name), v_phone, 'pendiente', 'web')
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'Ese turno acaba de ser reservado. Elegí otro horario.' using errcode = '23505';
end $$;

grant execute on function public.get_occupied_slots(date) to anon, authenticated;
grant execute on function public.create_public_booking(uuid, date, int, text, text, text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ─────────────── Row Level Security ───────────────

alter table public.complex              enable row level security;
alter table public.admins               enable row level security;
alter table public.courts               enable row level security;
alter table public.bookings             enable row level security;
alter table public.recurring_bookings   enable row level security;
alter table public.recurring_exceptions enable row level security;

-- complex: lectura pública, edición solo admin
drop policy if exists complex_read on public.complex;
create policy complex_read on public.complex for select using (true);
drop policy if exists complex_admin on public.complex;
create policy complex_admin on public.complex for update using (public.is_admin()) with check (public.is_admin());

-- admins: solo admins ven la lista
drop policy if exists admins_admin on public.admins;
create policy admins_admin on public.admins for select using (public.is_admin());

-- courts: el público ve las activas; admin gestiona todo
drop policy if exists courts_read on public.courts;
create policy courts_read on public.courts for select using (active or public.is_admin());
drop policy if exists courts_admin on public.courts;
create policy courts_admin on public.courts for all using (public.is_admin()) with check (public.is_admin());

-- bookings / recurring / exceptions: solo admin (el público usa las RPC)
drop policy if exists bookings_admin on public.bookings;
create policy bookings_admin on public.bookings for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists recurring_admin on public.recurring_bookings;
create policy recurring_admin on public.recurring_bookings for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists exceptions_admin on public.recurring_exceptions;
create policy exceptions_admin on public.recurring_exceptions for all using (public.is_admin()) with check (public.is_admin());

-- Realtime para que la agenda del admin se actualice sola.
do $$ begin
  alter publication supabase_realtime add table public.bookings;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.recurring_bookings;
exception when others then null; end $$;

-- ════════════════════════════════════════════════════════════════════
--  SEED (solo si está vacío). Fechas relativas a hoy para una demo viva.
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  c1 uuid := '11111111-1111-1111-1111-111111111111';
  c2 uuid := '22222222-2222-2222-2222-222222222222';
  c3 uuid := '33333333-3333-3333-3333-333333333333';
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if exists (select 1 from public.complex) then
    raise notice 'Seed omitido: ya hay datos.';
    return;
  end if;

  insert into public.complex (name, address, whatsapp, open_hour, close_hour, deposit_hint)
  values ('Complejo El Predio', 'Av. del Deporte 1234, Ciudad', '5493516464804', 9, 24,
          'Para confirmar tu turno podés señar el 30% por transferencia.');

  insert into public.admins (email) values ('admin@elpredio.com') on conflict do nothing;

  insert into public.courts (id, name, football_type, surface, covered, price_per_hour, active, sort_order) values
    (c1, 'Cancha 1', 'F5',  'sintetico', true,  36000, true, 1),
    (c2, 'Cancha 2', 'F7',  'sintetico', false, 54000, true, 2),
    (c3, 'Cancha 3', 'F11', 'natural',   false, 95000, true, 3);

  -- Turnos fijos: martes 21:00 en Cancha 1, jueves 20:00 en Cancha 2 y uno en el día de hoy (22:00, Cancha 3).
  insert into public.recurring_bookings (court_id, weekday, hour, first_name, last_name, whatsapp, start_date)
  select v.court, v.dow, v.hour, v.fn, v.ln, v.wa,
         (today - 21) - (((extract(dow from today - 21)::int - v.dow) + 7) % 7)
  from (values
    (c1, 2, 21, 'Martín', 'Gómez',     '5491155550101'),
    (c2, 4, 20, 'Lucía',  'Fernández', '5491155550102'),
    (c3, extract(dow from today)::int, 22, 'Club', 'Veteranos', '5491155550103')
  ) as v(court, dow, hour, fn, ln, wa);

  -- Reservas de muestra con distintos estados (se omiten las que pisan un turno fijo).
  insert into public.bookings (court_id, date, hour, first_name, last_name, whatsapp, status, source)
  select v.court, today + v.off, v.hour, v.fn, v.ln, v.wa, v.st, v.src
  from (values
    (c1, -1, 19, 'Juan',      'Pérez',     '5491155551001', 'pagado',    'admin'),
    (c1, -1, 20, 'Sofía',     'Rodríguez', '5491155551002', 'pagado',    'web'),
    (c2, -1, 21, 'Diego',     'Martínez',  '5491155551003', 'pagado',    'web'),
    (c1,  0, 18, 'Valentina', 'López',     '5491155551004', 'pagado',    'admin'),
    (c1,  0, 19, 'Nicolás',   'García',    '5491155551005', 'senado',    'web'),
    (c1,  0, 20, 'Camila',    'Sánchez',   '5491155551006', 'pendiente', 'web'),
    (c2,  0, 19, 'Tomás',     'Romero',    '5491155551007', 'pagado',    'admin'),
    (c2,  0, 21, 'Agustina',  'Díaz',      '5491155551008', 'senado',    'web'),
    (c2,  0, 22, 'Facundo',   'Álvarez',   '5491155551009', 'pendiente', 'web'),
    (c3,  0, 20, 'Julieta',   'Torres',    '5491155551010', 'senado',    'admin'),
    (c3,  0, 23, 'Juan',      'Pérez',     '5491155551001', 'pendiente', 'web'),
    (c1,  1, 20, 'Sofía',     'Rodríguez', '5491155551002', 'pendiente', 'web'),
    (c1,  1, 22, 'Diego',     'Martínez',  '5491155551003', 'senado',    'admin'),
    (c2,  1, 19, 'Valentina', 'López',     '5491155551004', 'pendiente', 'web'),
    (c3,  1, 21, 'Nicolás',   'García',    '5491155551005', 'pagado',    'web'),
    (c1,  2, 21, 'Camila',    'Sánchez',   '5491155551006', 'pendiente', 'admin'),
    (c2,  2, 20, 'Tomás',     'Romero',    '5491155551007', 'senado',    'web')
  ) as v(court, off, hour, fn, ln, wa, st, src)
  where not public.recurring_blocks(v.court, today + v.off, v.hour);
end $$;

-- ─────────────── Último paso (manual) ───────────────
-- Creá el usuario administrador en: Authentication → Users → Add user
--   Email: admin@elpredio.com   ·   Password: la que quieras   ·   ✔ Auto Confirm User
-- Para sumar otro admin:  insert into public.admins (email) values ('otro@mail.com');
