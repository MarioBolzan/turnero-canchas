"use client";
import type { DataStore, AdminUser } from "./store";
import type { Booking, Court } from "./types";
import { buildSeed, DEMO_VERSION, type DemoDB } from "./seed";
import { addDaysISO, todayISO, weekdayOf } from "./dates";
import { assertRecurringFree, assertSlotFree, buildAgenda, recurringAppliesOn, slotKey } from "./engine";

const DB_KEY = "turnero-demo-db";
const AUTH_KEY = "turnero-demo-auth";
const CHANGE_EVENT = "turnero-demo-change";

export const DEMO_CREDENTIALS = { email: "admin@elpredio.com", password: "demo1234" };

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function load(): DemoDB {
  const raw = localStorage.getItem(DB_KEY);
  if (raw) {
    try {
      const db = JSON.parse(raw) as DemoDB;
      if (db.version === DEMO_VERSION) return db;
    } catch {
      /* datos corruptos: se regenera el seed */
    }
  }
  const seed = buildSeed();
  localStorage.setItem(DB_KEY, JSON.stringify(seed));
  return seed;
}

function save(db: DemoDB) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Pequeña latencia simulada para que la UI se comporte como con un backend real. */
const tick = () => new Promise((r) => setTimeout(r, 120));

export function createLocalStore(): DataStore {
  return {
    mode: "demo",

    async getSettings() {
      return load().settings;
    },

    async listCourts(opts) {
      const courts = [...load().courts].sort((a, b) => a.sort_order - b.sort_order);
      return opts?.includeInactive ? courts : courts.filter((c) => c.active);
    },

    async getOccupied(date) {
      const db = load();
      const set = new Set<string>();
      for (const b of db.bookings)
        if (b.date === date && b.status !== "cancelado") set.add(slotKey(b.court_id, b.hour));
      for (const r of db.recurrings)
        if (recurringAppliesOn(r, date, db.exceptions)) set.add(slotKey(r.court_id, r.hour));
      return set;
    },

    async createPublicBooking(input) {
      await tick();
      const db = load();
      const court = db.courts.find((c) => c.id === input.court_id && c.active);
      if (!court) throw new Error("La cancha no está disponible.");
      if (input.hour < db.settings.open_hour || input.hour >= db.settings.close_hour)
        throw new Error("Horario fuera de la franja de atención.");
      const now = new Date();
      if (input.date < todayISO() || (input.date === todayISO() && input.hour <= now.getHours()))
        throw new Error("Ese horario ya pasó.");
      assertSlotFree(input.court_id, input.date, input.hour, db.bookings, db.recurrings, db.exceptions);
      const booking: Booking = {
        id: uid(),
        ...input,
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        status: "pendiente",
        source: "web",
        recurring_id: null,
        created_at: new Date().toISOString(),
      };
      db.bookings.push(booking);
      save(db);
      return booking;
    },

    async getAgenda(date) {
      const db = load();
      const courts = [...db.courts].filter((c) => c.active).sort((a, b) => a.sort_order - b.sort_order);
      return buildAgenda(date, courts, db.bookings, db.recurrings, db.exceptions);
    },

    async createAdminBooking(input, status) {
      await tick();
      const db = load();
      assertSlotFree(input.court_id, input.date, input.hour, db.bookings, db.recurrings, db.exceptions);
      db.bookings.push({
        id: uid(),
        ...input,
        status,
        source: "admin",
        recurring_id: null,
        created_at: new Date().toISOString(),
      });
      save(db);
    },

    async createRecurring(input) {
      await tick();
      const db = load();
      assertSlotFree(input.court_id, input.start_date, input.hour, db.bookings, db.recurrings, db.exceptions);
      assertRecurringFree(input.court_id, input.start_date, input.hour, db.bookings, db.recurrings);
      db.recurrings.push({
        id: uid(),
        court_id: input.court_id,
        weekday: weekdayOf(input.start_date),
        hour: input.hour,
        first_name: input.first_name,
        last_name: input.last_name,
        whatsapp: input.whatsapp,
        start_date: input.start_date,
        end_date: null,
        created_at: new Date().toISOString(),
      });
      save(db);
    },

    async listRecurring() {
      const today = todayISO();
      return load().recurrings.filter((r) => r.end_date === null || r.end_date >= today);
    },

    async setBookingStatus(id, status) {
      await tick();
      const db = load();
      const b = db.bookings.find((x) => x.id === id);
      if (!b) throw new Error("Reserva no encontrada.");
      b.status = status;
      if (status === "cancelado" && b.recurring_id) {
        db.exceptions.push({ id: uid(), recurring_id: b.recurring_id, date: b.date });
      }
      save(db);
    },

    async setOccurrenceStatus(recurringId, date, status) {
      await tick();
      const db = load();
      const r = db.recurrings.find((x) => x.id === recurringId);
      if (!r) throw new Error("Turno fijo no encontrado.");
      if (status === "cancelado") {
        db.exceptions.push({ id: uid(), recurring_id: r.id, date });
      } else {
        db.bookings.push({
          id: uid(),
          court_id: r.court_id,
          date,
          hour: r.hour,
          first_name: r.first_name,
          last_name: r.last_name,
          whatsapp: r.whatsapp,
          status,
          source: "admin",
          recurring_id: r.id,
          created_at: new Date().toISOString(),
        });
      }
      save(db);
    },

    async releaseOccurrence(recurringId, date) {
      await tick();
      const db = load();
      db.exceptions.push({ id: uid(), recurring_id: recurringId, date });
      for (const b of db.bookings)
        if (b.recurring_id === recurringId && b.date === date) b.status = "cancelado";
      save(db);
    },

    async endRecurring(recurringId, fromDate) {
      await tick();
      const db = load();
      const r = db.recurrings.find((x) => x.id === recurringId);
      if (!r) throw new Error("Turno fijo no encontrado.");
      r.end_date = addDaysISO(fromDate, -1);
      for (const b of db.bookings)
        if (b.recurring_id === recurringId && b.date >= fromDate) b.status = "cancelado";
      save(db);
    },

    async saveCourt(court) {
      await tick();
      const db = load();
      if (court.id) {
        const i = db.courts.findIndex((c) => c.id === court.id);
        if (i >= 0) db.courts[i] = { ...(court as Court) };
      } else {
        db.courts.push({ ...court, id: uid() });
      }
      save(db);
    },

    async deleteCourt(id) {
      await tick();
      const db = load();
      const today = todayISO();
      const hasFuture =
        db.bookings.some((b) => b.court_id === id && b.date >= today && b.status !== "cancelado") ||
        db.recurrings.some((r) => r.court_id === id && (r.end_date === null || r.end_date >= today));
      if (hasFuture)
        throw new Error("La cancha tiene reservas o turnos fijos futuros. Desactivala en lugar de eliminarla.");
      db.courts = db.courts.filter((c) => c.id !== id);
      save(db);
    },

    async updateSettings(settings) {
      await tick();
      const db = load();
      db.settings = settings;
      save(db);
    },

    async getUser(): Promise<AdminUser | null> {
      return localStorage.getItem(AUTH_KEY) ? { email: DEMO_CREDENTIALS.email } : null;
    },

    async signIn(email, password) {
      await tick();
      if (email.trim().toLowerCase() !== DEMO_CREDENTIALS.email || password !== DEMO_CREDENTIALS.password)
        throw new Error("Credenciales inválidas.");
      localStorage.setItem(AUTH_KEY, "1");
    },

    async signOut() {
      localStorage.removeItem(AUTH_KEY);
    },

    subscribe(cb) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === DB_KEY) cb();
      };
      window.addEventListener(CHANGE_EVENT, cb);
      window.addEventListener("storage", onStorage);
      return () => {
        window.removeEventListener(CHANGE_EVENT, cb);
        window.removeEventListener("storage", onStorage);
      };
    },

    async resetDemo() {
      save(buildSeed());
    },
  };
}
