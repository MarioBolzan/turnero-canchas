"use client";
import { useState } from "react";
import { CheckCircle2, Loader2, MessageCircle, CalendarDays, Clock, MapPin } from "lucide-react";
import { toast } from "sonner";
import { getStore } from "@/lib/data";
import { validateContact } from "@/lib/engine";
import { formatLongDate, formatMoney, slotLabel } from "@/lib/dates";
import { normalizePhone, waLink } from "@/lib/whatsapp";
import { FOOTBALL_LABEL, type Booking, type ComplexSettings, type Court } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface SlotSelection {
  court: Court;
  date: string;
  hour: number;
}

export function BookingDialog({
  selection,
  settings,
  onClose,
  onBooked,
}: {
  selection: SlotSelection | null;
  settings: ComplexSettings;
  onClose: () => void;
  onBooked: () => void;
}) {
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<Booking | null>(null);

  function close() {
    setDone(null);
    setFormError(null);
    onClose();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selection) return;
    const err = validateContact(first, last, phone);
    if (err) return setFormError(err);
    setSending(true);
    setFormError(null);
    try {
      const b = await getStore().createPublicBooking({
        court_id: selection.court.id,
        date: selection.date,
        hour: selection.hour,
        first_name: first,
        last_name: last,
        whatsapp: normalizePhone(phone),
      });
      setDone(b);
      onBooked();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "No se pudo reservar.";
      setFormError(msg);
      toast.error(msg);
      onBooked();
    } finally {
      setSending(false);
    }
  }

  const code = done ? done.id.replace(/-/g, "").slice(0, 6).toUpperCase() : "";
  const waText =
    done && selection
      ? `¡Hola ${settings.name}! Reservé un turno:\n` +
        `• Cancha: ${selection.court.name} (${FOOTBALL_LABEL[selection.court.football_type]})\n` +
        `• Fecha: ${formatLongDate(selection.date)}\n` +
        `• Horario: ${slotLabel(selection.hour)}\n` +
        `• A nombre de: ${done.first_name} ${done.last_name}\n` +
        `• Código: #${code}\n` +
        `Quedo atento/a para confirmar la seña. ¡Gracias!`
      : "";

  return (
    <Dialog open={!!selection} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        {selection && !done && (
          <>
            <DialogHeader>
              <DialogTitle>Reservar turno</DialogTitle>
              <DialogDescription>Completá tus datos. Sin registro.</DialogDescription>
            </DialogHeader>
            <SlotSummary selection={selection} />
            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="first">Nombre</Label>
                  <Input id="first" autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="last">Apellido</Label>
                  <Input id="last" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">WhatsApp</Label>
                <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="Ej: 11 5555 1234" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </div>
              {formError && <p className="text-destructive text-sm">{formError}</p>}
              <Button type="submit" size="lg" className="w-full" disabled={sending}>
                {sending && <Loader2 className="animate-spin" />} Confirmar reserva
              </Button>
            </form>
          </>
        )}
        {selection && done && (
          <div className="space-y-5 text-center">
            <CheckCircle2 className="text-primary mx-auto size-14" />
            <div>
              <DialogTitle className="text-2xl">¡Turno reservado!</DialogTitle>
              <DialogDescription className="mt-1">Tu reserva quedó registrada como <b className="text-amber-700">Pendiente</b>.</DialogDescription>
            </div>
            <div className="bg-muted/60 rounded-xl border border-dashed p-4 text-left">
              <div className="flex items-center justify-between border-b border-dashed pb-2">
                <span className="text-muted-foreground text-xs uppercase">Comprobante</span>
                <span className="font-mono text-sm font-bold">#{code}</span>
              </div>
              <div className="pt-3"><SlotSummary selection={selection} bare /></div>
              <p className="mt-3 text-sm">A nombre de <b>{done.first_name} {done.last_name}</b></p>
            </div>
            {settings.deposit_hint && <p className="text-muted-foreground text-sm">{settings.deposit_hint}</p>}
            <Button asChild variant="whatsapp" size="lg" className="w-full">
              <a href={waLink(settings.whatsapp, waText)} target="_blank" rel="noreferrer">
                <MessageCircle /> Enviar confirmación por WhatsApp
              </a>
            </Button>
            <Button variant="ghost" className="w-full" onClick={close}>Volver a la grilla</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SlotSummary({ selection, bare }: { selection: SlotSelection; bare?: boolean }) {
  const rows = [
    { icon: MapPin, text: `${selection.court.name} · ${FOOTBALL_LABEL[selection.court.football_type]}` },
    { icon: CalendarDays, text: formatLongDate(selection.date) },
    { icon: Clock, text: `${slotLabel(selection.hour)} hs` },
  ];
  return (
    <div className={bare ? "space-y-1.5" : "bg-secondary/60 space-y-1.5 rounded-lg p-3"}>
      {rows.map(({ icon: Icon, text }) => (
        <p key={text} className="flex items-center gap-2 text-sm"><Icon className="text-primary size-4" />{text}</p>
      ))}
      <p className="pt-1 text-sm font-semibold">Total: {formatMoney(selection.court.price_per_hour)}</p>
    </div>
  );
}
