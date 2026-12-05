export function onlyDigits(s: string): string {
  return s.replace(/\D/g, "");
}
export function waLink(phone: string, text?: string): string {
  const base = `https://wa.me/${onlyDigits(phone)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
