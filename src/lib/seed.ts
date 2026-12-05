import type { Booking, ComplexSettings, Court, PaymentStatus, RecurringBooking, RecurringException } from "./types";
import { addDaysISO, todayISO, weekdayOf } from "./dates";
import { recurringAppliesOn } from "./engine";

export interface DemoDB {
  version: number;
  settings: ComplexSettings;
  courts: Court[];
  bookings: Booking[];
  recurrings: RecurringBooking[];
  exceptions: RecurringException[];
}

export const DEMO_VERSION = 2;

/** Datos de ejemplo generados relativos a hoy, para que la demo siempre luzca "viva". */
export function buildSeed(): DemoDB {
  const today = todayISO();
  const now = new Date().toISOString();

  const settings: ComplexSettings = {
    id: "complex-1",
    name: "Complejo El Predio",
    address: "Av. del Deporte 1234, Ciudad",
    whatsapp: "5493516464804",
    open_hour: 9,
    close_hour: 24,
    deposit_hint: "Para confirmar tu turno podés señar el 30% por transferencia.",
  };

  const courts: Court[] = [
    { id: "court-1", name: "Cancha 1", football_type: "F5", surface: "sintetico", covered: true, price_per_hour: 36000, active: true, sort_order: 1 },
    { id: "court-2", name: "Cancha 2", football_type: "F7", surface: "sintetico", covered: false, price_per_hour: 54000, active: true, sort_order: 2 },
    { id: "court-3", name: "Cancha 3", football_type: "F11", surface: "natural", covered: false, price_per_hour: 95000, active: true, sort_order: 3 },
  ];

  // Primer martes en el pasado (o hoy) como inicio del turno fijo de ejemplo.
  const back = (wd: number) => {
    let d = addDaysISO(today, -21);
    while (weekdayOf(d) !== wd) d = addDaysISO(d, -1);
    return d;
  };

  const recurrings: RecurringBooking[] = [
    { id: "rec-1", court_id: "court-1", weekday: 2, hour: 21, first_name: "Martín", last_name: "Gómez", whatsapp: "5491155550101", start_date: back(2), end_date: null, created_at: now },
    { id: "rec-2", court_id: "court-2", weekday: 4, hour: 20, first_name: "Lucía", last_name: "Fernández", whatsapp: "5491155550102", start_date: back(4), end_date: null, created_at: now },
    // Un turno fijo en el día de hoy para que se vea en la agenda desde el primer arranque.
    { id: "rec-3", court_id: "court-3", weekday: weekdayOf(today), hour: 22, first_name: "Club", last_name: "Veteranos", whatsapp: "5491155550103", start_date: back(weekdayOf(today)), end_date: null, created_at: now },
  ];

  const people: [string, string, string][] = [
    ["Juan", "Pérez", "5491155551001"],
    ["Sofía", "Rodríguez", "5491155551002"],
    ["Diego", "Martínez", "5491155551003"],
    ["Valentina", "López", "5491155551004"],
    ["Nicolás", "García", "5491155551005"],
    ["Camila", "Sánchez", "5491155551006"],
    ["Tomás", "Romero", "5491155551007"],
    ["Agustina", "Díaz", "5491155551008"],
    ["Facundo", "Álvarez", "5491155551009"],
    ["Julieta", "Torres", "5491155551010"],
  ];

  const plan: [number, string, number, PaymentStatus][] = [
    // [díaOffset, cancha, hora, estado]
    [-1, "court-1", 19, "pagado"],
    [-1, "court-1", 20, "pagado"],
    [-1, "court-2", 21, "pagado"],
    [0, "court-1", 18, "pagado"],
    [0, "court-1", 19, "senado"],
    [0, "court-1", 20, "pendiente"],
    [0, "court-2", 19, "pagado"],
    [0, "court-2", 21, "senado"],
    [0, "court-2", 22, "pendiente"],
    [0, "court-3", 20, "senado"],
    [0, "court-3", 23, "pendiente"],
    [1, "court-1", 20, "pendiente"],
    [1, "court-1", 22, "senado"],
    [1, "court-2", 19, "pendiente"],
    [1, "court-3", 21, "pagado"],
    [2, "court-1", 21, "pendiente"],
    [2, "court-2", 20, "senado"],
  ];

  const bookings: Booking[] = [];
  plan.forEach(([offset, court, hour, status], i) => {
    const date = addDaysISO(today, offset);
    // No pisar turnos fijos.
    if (recurrings.some((r) => r.court_id === court && r.hour === hour && recurringAppliesOn(r, date, []))) return;
    const [first, last, phone] = people[i % people.length];
    bookings.push({
      id: `bk-${i + 1}`,
      court_id: court,
      date,
      hour,
      first_name: first,
      last_name: last,
      whatsapp: phone,
      status,
      source: i % 3 === 0 ? "admin" : "web",
      recurring_id: null,
      created_at: now,
    });
  });

  return { version: DEMO_VERSION, settings, courts, bookings, recurrings, exceptions: [] };
}
