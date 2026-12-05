"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DataStore } from "./store";
import type { Booking, ComplexSettings, Court, RecurringBooking, RecurringException } from "./types";
import { addDaysISO, todayISO, weekdayOf } from "./dates";
import { assertRecurringFree, assertSlotFree, buildAgenda, ConflictError, slotKey } from "./engine";

type PgError = { code?: string; message: string } | null;

function check(error: PgError): void {
  if (!error) return;
  if (error.code === "23505" || error.code === "23P01")
    throw new ConflictError("Ese turno ya está ocupado. Elegí otro horario.");
  throw new Error(error.message);
}

export function createSupabaseStore(url: string, anonKey: string): DataStore {
  const sb: SupabaseClient = createBrowserClient(url, anonKey);

  async function slotData(courtId: string, date: string, hour: number) {
    const [b, r, e] = await Promise.all([
      sb.from("bookings").select("*").eq("court_id", courtId).eq("hour", hour).gte("date", date).neq("status", "cancelado"),
      sb.from("recurring_bookings").select("*").eq("court_id", courtId).eq("hour", hour),
      sb.from("recurring_exceptions").select("*").gte("date", date),
    ]);
    check(b.error);
    check(r.error);
    check(e.error);
    return {
      bookings: (b.data ?? []) as Booking[],
      recurrings: (r.data ?? []) as RecurringBooking[],
      exceptions: (e.data ?? []) as RecurringException[],
    };
  }

  return {
    mode: "supabase",

    async getSettings() {
      const { data, error } = await sb.from("complex").select("*").limit(1).single();
      check(error);
      return data as ComplexSettings;
    },

    async listCourts(opts) {
      let q = sb.from("courts").select("*").order("sort_order");
      if (!opts?.includeInactive) q = q.eq("active", true);
      const { data, error } = await q;
      check(error);
      return (data ?? []).map((c) => ({ ...c, price_per_hour: Number(c.price_per_hour) })) as Court[];
    },

    async getOccupied(date) {
      const { data, error } = await sb.rpc("get_occupied_slots", { p_date: date });
      check(error);
      return new Set((data ?? []).map((r: { court_id: string; hour: number }) => slotKey(r.court_id, r.hour)));
    },

    async createPublicBooking(input) {
      const { data, error } = await sb.rpc("create_public_booking", {
        p_court_id: input.court_id,
        p_date: input.date,
        p_hour: input.hour,
        p_first_name: input.first_name.trim(),
        p_last_name: input.last_name.trim(),
        p_whatsapp: input.whatsapp,
      });
      check(error);
      return {
        id: String(data),
        ...input,
        status: "pendiente",
        source: "web",
        recurring_id: null,
        created_at: new Date().toISOString(),
      };
    },

    async getAgenda(date) {
      const [courts, b, r, e] = await Promise.all([
        this.listCourts(),
        sb.from("bookings").select("*").eq("date", date).neq("status", "cancelado"),
        sb
          .from("recurring_bookings")
          .select("*")
          .eq("weekday", weekdayOf(date))
          .lte("start_date", date)
          .or(`end_date.is.null,end_date.gte.${date}`),
        sb.from("recurring_exceptions").select("*").eq("date", date),
      ]);
      check(b.error);
      check(r.error);
      check(e.error);
      return buildAgenda(date, courts, (b.data ?? []) as Booking[], (r.data ?? []) as RecurringBooking[], (e.data ?? []) as RecurringException[]);
    },

    async createAdminBooking(input, status) {
      const d = await slotData(input.court_id, input.date, input.hour);
      assertSlotFree(input.court_id, input.date, input.hour, d.bookings, d.recurrings, d.exceptions);
      const { error } = await sb.from("bookings").insert({ ...input, status, source: "admin" });
      check(error);
    },

    async createRecurring(input) {
      const d = await slotData(input.court_id, input.start_date, input.hour);
      assertSlotFree(input.court_id, input.start_date, input.hour, d.bookings, d.recurrings, d.exceptions);
      assertRecurringFree(input.court_id, input.start_date, input.hour, d.bookings, d.recurrings);
      const { error } = await sb.from("recurring_bookings").insert({
        court_id: input.court_id,
        weekday: weekdayOf(input.start_date),
        hour: input.hour,
        first_name: input.first_name,
        last_name: input.last_name,
        whatsapp: input.whatsapp,
        start_date: input.start_date,
      });
      check(error);
    },

    async listRecurring() {
      const { data, error } = await sb
        .from("recurring_bookings")
        .select("*")
        .or(`end_date.is.null,end_date.gte.${todayISO()}`)
        .order("weekday")
        .order("hour");
      check(error);
      return (data ?? []) as RecurringBooking[];
    },

    async setBookingStatus(id, status) {
      const { data, error } = await sb.from("bookings").update({ status }).eq("id", id).select().single();
      check(error);
      const b = data as Booking;
      if (status === "cancelado" && b.recurring_id) {
        const ex = await sb.from("recurring_exceptions").upsert({ recurring_id: b.recurring_id, date: b.date }, { onConflict: "recurring_id,date" });
        check(ex.error);
      }
    },

    async setOccurrenceStatus(recurringId, date, status) {
      if (status === "cancelado") return this.releaseOccurrence(recurringId, date);
      const { data: r, error } = await sb.from("recurring_bookings").select("*").eq("id", recurringId).single();
      check(error);
      const rec = r as RecurringBooking;
      const ins = await sb.from("bookings").insert({
        court_id: rec.court_id,
        date,
        hour: rec.hour,
        first_name: rec.first_name,
        last_name: rec.last_name,
        whatsapp: rec.whatsapp,
        status,
        source: "admin",
        recurring_id: rec.id,
      });
      check(ins.error);
    },

    async releaseOccurrence(recurringId, date) {
      const ex = await sb.from("recurring_exceptions").upsert({ recurring_id: recurringId, date }, { onConflict: "recurring_id,date" });
      check(ex.error);
      const up = await sb.from("bookings").update({ status: "cancelado" }).eq("recurring_id", recurringId).eq("date", date);
      check(up.error);
    },

    async endRecurring(recurringId, fromDate) {
      const a = await sb.from("recurring_bookings").update({ end_date: addDaysISO(fromDate, -1) }).eq("id", recurringId);
      check(a.error);
      const b = await sb.from("bookings").update({ status: "cancelado" }).eq("recurring_id", recurringId).gte("date", fromDate);
      check(b.error);
    },

    async saveCourt(court) {
      const { error } = court.id
        ? await sb.from("courts").update(court).eq("id", court.id)
        : await sb.from("courts").insert(court);
      check(error);
    },

    async deleteCourt(id) {
      const today = todayISO();
      const [b, r] = await Promise.all([
        sb.from("bookings").select("id", { count: "exact", head: true }).eq("court_id", id).gte("date", today).neq("status", "cancelado"),
        sb.from("recurring_bookings").select("id", { count: "exact", head: true }).eq("court_id", id).or(`end_date.is.null,end_date.gte.${today}`),
      ]);
      if ((b.count ?? 0) > 0 || (r.count ?? 0) > 0)
        throw new Error("La cancha tiene reservas o turnos fijos futuros. Desactivala en lugar de eliminarla.");
      const { error } = await sb.from("courts").delete().eq("id", id);
      check(error);
    },

    async updateSettings(settings) {
      const { id, ...rest } = settings;
      const { error } = await sb.from("complex").update(rest).eq("id", id);
      check(error);
    },

    async getUser() {
      const { data } = await sb.auth.getUser();
      return data.user?.email ? { email: data.user.email } : null;
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error("Credenciales inválidas.");
      const { data: isAdmin } = await sb.rpc("is_admin");
      if (!isAdmin) {
        await sb.auth.signOut();
        throw new Error("Tu usuario no tiene permisos de administrador.");
      }
    },

    async signOut() {
      await sb.auth.signOut();
    },

    subscribe(cb) {
      const channel = sb
        .channel("turnero-changes")
        .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, cb)
        .on("postgres_changes", { event: "*", schema: "public", table: "recurring_bookings" }, cb)
        .subscribe();
      return () => {
        sb.removeChannel(channel);
      };
    },
  };
}
