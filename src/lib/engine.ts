/**
 * Reglas de negocio puras (sin I/O). Las usan tanto el modo demo (localStorage)
 * como el modo Supabase, así el comportamiento es idéntico en ambos.
 */
import type {
  AgendaData,
  AgendaEntry,
  Booking,
  Court,
  RecurringBooking,
  RecurringException,
} from "./types";
import { weekdayOf, formatShortDate, hourLabel } from "./dates";

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export const slotKey = (courtId: string, hour: number) => `${courtId}|${hour}`;

export function recurringAppliesOn(
  r: RecurringBooking,
  date: string,
  exceptions: RecurringException[]
): boolean {
  if (weekdayOf(date) !== r.weekday) return false;
  if (date < r.start_date) return false;
  if (r.end_date && date > r.end_date) return false;
  return !exceptions.some((e) => e.recurring_id === r.id && e.date === date);
}

/** Construye la agenda de un día: reservas activas + ocurrencias virtuales de turnos fijos. */
export function buildAgenda(
  date: string,
  courts: Court[],
  bookings: Booking[],
  recurrings: RecurringBooking[],
  exceptions: RecurringException[]
): AgendaData {
  const entries: Record<string, AgendaEntry> = {};
  const recById = new Map(recurrings.map((r) => [r.id, r]));
  for (const r of recurrings) {
    if (recurringAppliesOn(r, date, exceptions)) {
      entries[slotKey(r.court_id, r.hour)] = { kind: "recurring", recurring: r };
    }
  }
  for (const b of bookings) {
    if (b.date !== date || b.status === "cancelado") continue;
    entries[slotKey(b.court_id, b.hour)] = {
      kind: "booking",
      booking: b,
      recurring: b.recurring_id ? recById.get(b.recurring_id) ?? null : null,
    };
  }
  return { courts, entries };
}

/** Lanza ConflictError si el turno (cancha, fecha, hora) ya está tomado. */
export function assertSlotFree(
  courtId: string,
  date: string,
  hour: number,
  bookings: Booking[],
  recurrings: RecurringBooking[],
  exceptions: RecurringException[]
) {
  const taken = bookings.some(
    (b) => b.court_id === courtId && b.date === date && b.hour === hour && b.status !== "cancelado"
  );
  const fixed = recurrings.some(
    (r) => r.court_id === courtId && r.hour === hour && recurringAppliesOn(r, date, exceptions)
  );
  if (taken || fixed) {
    throw new ConflictError(
      `El turno de las ${hourLabel(hour)} del ${formatShortDate(date)} ya está ocupado. Elegí otro horario.`
    );
  }
}

/** Valida que un nuevo turno fijo no choque con reservas futuras ni con otro turno fijo. */
export function assertRecurringFree(
  courtId: string,
  startDate: string,
  hour: number,
  bookings: Booking[],
  recurrings: RecurringBooking[]
) {
  const weekday = weekdayOf(startDate);
  const clash = recurrings.find(
    (r) =>
      r.court_id === courtId &&
      r.hour === hour &&
      r.weekday === weekday &&
      (r.end_date === null || r.end_date >= startDate)
  );
  if (clash) {
    throw new ConflictError(
      `Ya existe un turno fijo (${clash.first_name} ${clash.last_name}) en esa cancha, día y horario.`
    );
  }
  const future = bookings
    .filter(
      (b) =>
        b.court_id === courtId &&
        b.hour === hour &&
        b.date >= startDate &&
        b.status !== "cancelado" &&
        weekdayOf(b.date) === weekday
    )
    .map((b) => formatShortDate(b.date));
  if (future.length) {
    throw new ConflictError(
      `No se puede crear el turno fijo: ya hay reservas en ese horario (${future.slice(0, 4).join(", ")}${
        future.length > 4 ? "…" : ""
      }). Cancelalas o elegí otro horario.`
    );
  }
}

export function validateContact(first: string, last: string, phone: string): string | null {
  if (first.trim().length < 2) return "Ingresá tu nombre.";
  if (last.trim().length < 2) return "Ingresá tu apellido.";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return "Ingresá un WhatsApp válido (con código de área).";
  return null;
}
