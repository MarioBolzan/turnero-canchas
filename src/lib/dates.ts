import { addDays, format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

/** Fecha local en formato YYYY-MM-DD. */
export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}
export function todayISO(): string {
  return toISODate(new Date());
}
export function addDaysISO(iso: string, n: number): string {
  return toISODate(addDays(parseISO(iso), n));
}
export function weekdayOf(iso: string): number {
  return parseISO(iso).getDay();
}
export function formatLongDate(iso: string): string {
  const s = format(parseISO(iso), "EEEE d 'de' MMMM", { locale: es });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function formatShortDate(iso: string): string {
  return format(parseISO(iso), "EEE d/MM", { locale: es });
}
export function hourLabel(h: number): string {
  return `${String(h % 24).padStart(2, "0")}:00`;
}
export function slotLabel(h: number): string {
  return `${hourLabel(h)} – ${hourLabel(h + 1)}`;
}
export function hoursRange(open: number, close: number): number[] {
  const out: number[] = [];
  for (let h = open; h < close; h++) out.push(h);
  return out;
}
export function formatMoney(n: number): string {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
}
