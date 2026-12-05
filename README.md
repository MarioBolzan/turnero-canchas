# ⚽ Turnero de Canchas

Sistema web genérico de reservas de turnos para complejos de canchas de fútbol.
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Lucide · Supabase.

## Arranque rápido (modo demo, sin configurar nada)

```bash
npm install
npm run dev        # http://localhost:3000
```

Mientras `.env.local` tenga los placeholders, la app corre en **modo demo**: los datos viven en el
`localStorage` del navegador y se cargan automáticamente con el seed (Complejo El Predio, 3 canchas,
turnos con distintos estados y turnos fijos semanales).

| Ruta     | Qué es |
|----------|--------|
| `/`      | Vista pública: elegir fecha, ver grilla y reservar (sin registro). |
| `/admin` | Panel del dueño: KPIs, agenda diaria, turnos fijos, canchas y configuración. |

**Credenciales demo:** `admin@elpredio.com` / `demo1234` (o el botón *Acceso rápido demo*).
En *Complejo → Restablecer* se vuelve a cargar el seed.

## Conectar Supabase (≈1 minuto)

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: pegá `supabase/schema.sql` y ejecutalo (tablas, RLS, funciones y seed).
3. **Authentication → Users → Add user**: `admin@elpredio.com` + la contraseña que quieras, con *Auto Confirm*.
4. **Project Settings → API**: copiá *Project URL* y *anon public key* en `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
5. Reiniciá `npm run dev`. El panel mostrará la etiqueta **Supabase** en lugar de *Modo demo*.

Para sumar administradores: `insert into public.admins (email) values ('otro@mail.com');` y crear el usuario en Auth.

## Reglas de negocio

- **Turnos de 1 hora** dentro del horario de apertura/cierre del complejo.
- **Cero solapamientos** (web y admin, turnos puntuales y fijos):
  - índice único parcial `(court_id, date, hour) where status <> 'cancelado'`;
  - trigger que impide reservar sobre un turno fijo y otro que impide crear un fijo sobre reservas futuras u otro fijo;
  - la misma validación corre en el cliente (`src/lib/engine.ts`) para dar mensajes claros.
- **Estados de pago:** Pendiente (amarillo), Señado (azul), Pagado (verde), Cancelado (rojo, libera el horario). Las reservas web entran como Pendiente.
- **Turnos fijos semanales:** bloquean ese día/hora hacia el futuro. Se puede liberar una fecha puntual (`recurring_exceptions`) o dar de baja la recurrencia desde una fecha (`end_date`). Cambiar el estado de pago de una ocurrencia la “materializa” como reserva vinculada al fijo.

## Seguridad (Supabase)

- El público **no puede leer reservas** (datos personales): usa las RPC `get_occupied_slots(date)` (solo cancha+hora) y `create_public_booking(...)` (valida horario, pasado, datos y solapamiento; siempre `pendiente`).
- Todas las tablas tienen RLS. Escritura y lectura de reservas solo para emails presentes en `admins` (`is_admin()`).

## Estructura

```
src/app/page.tsx              Vista pública
src/app/admin/page.tsx        Panel admin
src/components/public/*       Grilla, modal de reserva y comprobante
src/components/admin/*        Login, agenda + KPIs, turnos fijos, canchas, configuración
src/components/ui/*           Componentes shadcn/ui
src/lib/engine.ts             Reglas de negocio puras (compartidas por ambos modos)
src/lib/local-store.ts        Modo demo (localStorage) + seed (src/lib/seed.ts)
src/lib/supabase-store.ts     Implementación Supabase (@supabase/ssr)
supabase/schema.sql           Esquema, RLS, funciones, triggers y seed
```

## Scripts

`npm run dev` · `npm run build` · `npm start` · `npm run lint`
