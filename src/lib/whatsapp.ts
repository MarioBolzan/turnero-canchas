export function onlyDigits(s: string): string {
  return s.replace(/\D/g, "");
}

/**
 * Normaliza un teléfono al formato internacional que espera wa.me.
 * Pensado para Argentina (código 54, móviles con 9):
 *   "11 5555 0000"        → 5491155550000
 *   "011 15 5555-0000"    → 5491155550000
 *   "+54 11 5555 0000"    → 5491155550000
 *   "351 15 555 0000"     → 5493515550000
 * Números de otros países (con su prefijo internacional) se dejan como están.
 */
export function normalizePhone(raw: string, country = "54"): string {
  let d = onlyDigits(raw);
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith(country)) {
    d = d.slice(country.length);
    if (d.startsWith("9")) d = d.slice(1);
    return `${country}9${stripLocal(d)}`;
  }
  const national = stripLocal(d);
  if (national.length === 10) return `${country}9${national}`;
  return d; // otro país u otro formato: se respeta
}

/** Quita el 0 de larga distancia y el "15" de celular (después de la característica). */
function stripLocal(d: string): string {
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 12) {
    for (const areaLen of [2, 3, 4]) {
      if (d.slice(areaLen, areaLen + 2) === "15") return d.slice(0, areaLen) + d.slice(areaLen + 2);
    }
  }
  return d;
}

export function waLink(phone: string, text?: string): string {
  const base = `https://wa.me/${normalizePhone(phone)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
