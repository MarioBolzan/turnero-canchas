export type PaymentStatus = "pendiente" | "senado" | "pagado" | "cancelado";
export type FootballType = "F5" | "F7" | "F8" | "F11";
export type Surface = "sintetico" | "natural" | "cemento" | "parquet";

export interface ComplexSettings {
  id: string;
  name: string;
  address: string;
  whatsapp: string; // solo dígitos, con código de país. Ej: 5491123456789
  open_hour: number; // 0-23
  close_hour: number; // 1-24 (último turno = close_hour - 1)
  deposit_hint?: string | null;
}

export interface Court {
  id: string;
  name: string;
  football_type: FootballType;
  surface: Surface;
  covered: boolean;
  price_per_hour: number;
  active: boolean;
  sort_order: number;
}

export interface Booking {
  id: string;
  court_id: string;
  date: string; // YYYY-MM-DD
  hour: number; // hora de inicio (0-23)
  first_name: string;
  last_name: string;
  whatsapp: string;
  status: PaymentStatus;
  source: "web" | "admin";
  recurring_id: string | null; // si es una ocurrencia materializada de un turno fijo
  notes?: string | null;
  created_at: string;
}

export interface RecurringBooking {
  id: string;
  court_id: string;
  weekday: number; // 0 = domingo ... 6 = sábado
  hour: number;
  first_name: string;
  last_name: string;
  whatsapp: string;
  start_date: string; // YYYY-MM-DD
  end_date: string | null; // null = indefinido
  created_at: string;
}

export interface RecurringException {
  id: string;
  recurring_id: string;
  date: string; // fecha liberada puntualmente
}

/** Celda de la agenda del admin. */
export type AgendaEntry =
  | { kind: "booking"; booking: Booking; recurring: RecurringBooking | null }
  | { kind: "recurring"; recurring: RecurringBooking }; // ocurrencia virtual de turno fijo

export interface AgendaData {
  courts: Court[];
  entries: Record<string, AgendaEntry>; // key = `${court_id}|${hour}`
}

export interface NewBookingInput {
  court_id: string;
  date: string;
  hour: number;
  first_name: string;
  last_name: string;
  whatsapp: string;
}

export interface NewRecurringInput {
  court_id: string;
  start_date: string;
  hour: number;
  first_name: string;
  last_name: string;
  whatsapp: string;
}

export const STATUS_LABEL: Record<PaymentStatus, string> = {
  pendiente: "Pendiente",
  senado: "Señado",
  pagado: "Pagado",
  cancelado: "Cancelado",
};

export const FOOTBALL_LABEL: Record<FootballType, string> = {
  F5: "Fútbol 5",
  F7: "Fútbol 7",
  F8: "Fútbol 8",
  F11: "Fútbol 11",
};

export const SURFACE_LABEL: Record<Surface, string> = {
  sintetico: "Césped sintético",
  natural: "Césped natural",
  cemento: "Cemento",
  parquet: "Parquet",
};

export const WEEKDAY_LABEL = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
