import type {
  AgendaData,
  Booking,
  ComplexSettings,
  Court,
  NewBookingInput,
  NewRecurringInput,
  PaymentStatus,
  RecurringBooking,
} from "./types";

export interface AdminUser {
  email: string;
}

export interface DataStore {
  mode: "demo" | "supabase";
  // Público
  getSettings(): Promise<ComplexSettings>;
  listCourts(opts?: { includeInactive?: boolean }): Promise<Court[]>;
  /** Claves `${court_id}|${hour}` ocupadas en la fecha (sin datos personales). */
  getOccupied(date: string): Promise<Set<string>>;
  createPublicBooking(input: NewBookingInput): Promise<Booking>;
  // Admin
  getAgenda(date: string): Promise<AgendaData>;
  createAdminBooking(input: NewBookingInput, status: PaymentStatus): Promise<void>;
  createRecurring(input: NewRecurringInput): Promise<void>;
  listRecurring(): Promise<RecurringBooking[]>;
  setBookingStatus(id: string, status: PaymentStatus): Promise<void>;
  /** Cambia el estado de una ocurrencia de turno fijo (la materializa como reserva). */
  setOccurrenceStatus(recurringId: string, date: string, status: PaymentStatus): Promise<void>;
  /** Libera una fecha puntual de un turno fijo. */
  releaseOccurrence(recurringId: string, date: string): Promise<void>;
  /** Da de baja la recurrencia a partir de `fromDate` (inclusive). */
  endRecurring(recurringId: string, fromDate: string): Promise<void>;
  saveCourt(court: Omit<Court, "id"> & { id?: string }): Promise<void>;
  deleteCourt(id: string): Promise<void>;
  updateSettings(settings: ComplexSettings): Promise<void>;
  // Auth
  getUser(): Promise<AdminUser | null>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Notifica cambios de datos (otra pestaña, etc.). Devuelve la función para desuscribirse. */
  subscribe(cb: () => void): () => void;
  resetDemo?(): Promise<void>;
}
