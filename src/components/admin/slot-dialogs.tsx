"use client";
import { useState } from "react";
import { Ban, CalendarX, Loader2, MessageCircle, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getStore } from "@/lib/data";
import { validateContact } from "@/lib/engine";
import { formatLongDate, hourLabel, slotLabel } from "@/lib/dates";
import { normalizePhone, waLink } from "@/lib/whatsapp";
import { STATUS_LABEL, WEEKDAY_LABEL, type AgendaEntry, type ComplexSettings, type PaymentStatus } from "@/lib/types";
import { weekdayOf } from "@/lib/dates";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/select";
import { StatusBadge } from "@/components/status";
import { cn } from "@/lib/utils";
import type { CellRef } from "./agenda";

const PAY_OPTIONS: PaymentStatus[] = ["pendiente", "senado", "pagado"];
const PAY_BTN: Record<string, string> = {
  pendiente: "data-[active=true]:bg-amber-400 data-[active=true]:text-amber-950 data-[active=true]:border-amber-400",
  senado: "data-[active=true]:bg-blue-600 data-[active=true]:text-white data-[active=true]:border-blue-600",
  pagado: "data-[active=true]:bg-emerald-600 data-[active=true]:text-white data-[active=true]:border-emerald-600",
};

export function EntryDialog({
  value,
  onClose,
  onChanged,
  settings,
}: {
  value: { cell: CellRef; entry: AgendaEntry } | null;
  onClose: () => void;
  onChanged: () => void;
  settings: ComplexSettings;
}) {
  const store = getStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  if (!value) return <Dialog open={false} />;
  const { cell, entry } = value;
  const person = entry.kind === "recurring" ? entry.recurring : entry.booking;
  const recurring = entry.kind === "recurring" ? entry.recurring : entry.recurring;
  const current: PaymentStatus | null = entry.kind === "booking" ? entry.booking.status : null;

  async function run(key: string, fn: () => Promise<void>, ok: string) {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
      onChanged();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ocurrió un error");
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  }

  const setStatus = (s: PaymentStatus) =>
    run(
      s,
      () => (entry.kind === "booking" ? store.setBookingStatus(entry.booking.id, s) : store.setOccurrenceStatus(entry.recurring.id, cell.date, s)),
      `Turno marcado como ${STATUS_LABEL[s]}`
    );

  const waText = `¡Hola ${person.first_name}! Te escribimos de ${settings.name} por tu turno del ${formatLongDate(cell.date)} a las ${hourLabel(cell.hour)} en ${cell.court.name}.`;

  return (
    <Dialog open onOpenChange={(o) => { if (!o) { setConfirm(null); onClose(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{person.first_name} {person.last_name}</DialogTitle>
          <DialogDescription>
            {cell.court.name} · {formatLongDate(cell.date)} · {slotLabel(cell.hour)}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={current ?? "fijo"} />
          {recurring && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800">
              <Repeat className="size-3" /> Fijo: todos los {WEEKDAY_LABEL[recurring.weekday]} {hourLabel(recurring.hour)}
            </span>
          )}
          {entry.kind === "booking" && (
            <span className="text-muted-foreground text-xs">Origen: {entry.booking.source === "web" ? "Web" : "Panel"}</span>
          )}
        </div>

        <div className="space-y-2">
          <Label>Estado de pago</Label>
          <div className="grid grid-cols-3 gap-2">
            {PAY_OPTIONS.map((s) => (
              <Button
                key={s}
                variant="outline"
                data-active={current === s}
                disabled={!!busy || current === s}
                onClick={() => setStatus(s)}
                className={cn("disabled:opacity-100", PAY_BTN[s])}
              >
                {busy === s && <Loader2 className="animate-spin" />}
                {STATUS_LABEL[s]}
              </Button>
            ))}
          </div>
        </div>

        <Button asChild variant="whatsapp">
          <a href={waLink(person.whatsapp, waText)} target="_blank" rel="noreferrer">
            <MessageCircle /> WhatsApp del cliente (+{person.whatsapp})
          </a>
        </Button>

        <div className="space-y-2 border-t pt-4">
          {recurring ? (
            <>
              <ConfirmButton
                id="release"
                confirm={confirm}
                setConfirm={setConfirm}
                busy={busy}
                icon={CalendarX}
                label="Liberar solo esta fecha"
                confirmLabel="Confirmar: liberar esta fecha"
                onConfirm={() => run("release", () => store.releaseOccurrence(recurring.id, cell.date), "Fecha liberada")}
              />
              <ConfirmButton
                id="end"
                confirm={confirm}
                setConfirm={setConfirm}
                busy={busy}
                icon={Trash2}
                label="Dar de baja el turno fijo (desde esta fecha)"
                confirmLabel="Confirmar baja de la recurrencia"
                onConfirm={() => run("end", () => store.endRecurring(recurring.id, cell.date), "Turno fijo dado de baja")}
              />
            </>
          ) : (
            <ConfirmButton
              id="cancel"
              confirm={confirm}
              setConfirm={setConfirm}
              busy={busy}
              icon={Ban}
              label="Cancelar turno (libera el horario)"
              confirmLabel="Confirmar cancelación"
              onConfirm={() => run("cancel", () => store.setBookingStatus((entry as Extract<AgendaEntry, { kind: "booking" }>).booking.id, "cancelado"), "Turno cancelado")}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmButton({
  id, confirm, setConfirm, busy, icon: Icon, label, confirmLabel, onConfirm,
}: {
  id: string;
  confirm: string | null;
  setConfirm: (s: string | null) => void;
  busy: string | null;
  icon: React.ElementType;
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  const armed = confirm === id;
  return (
    <Button
      variant={armed ? "destructive" : "outline"}
      className={cn("w-full", !armed && "text-destructive border-red-200 hover:bg-red-50 hover:text-destructive")}
      disabled={!!busy}
      onClick={() => (armed ? onConfirm() : setConfirm(id))}
    >
      {busy === id ? <Loader2 className="animate-spin" /> : <Icon />}
      {armed ? confirmLabel : label}
    </Button>
  );
}

export function NewBookingDialog({ cell, onClose, onCreated }: { cell: CellRef | null; onClose: () => void; onCreated: () => void }) {
  const store = getStore();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<PaymentStatus>("pendiente");
  const [fixed, setFixed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setFirst(""); setLast(""); setPhone(""); setStatus("pendiente"); setFixed(false); setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!cell) return;
    const err = validateContact(first, last, phone);
    if (err) return setError(err);
    setBusy(true);
    setError(null);
    const base = { court_id: cell.court.id, hour: cell.hour, first_name: first.trim(), last_name: last.trim(), whatsapp: normalizePhone(phone) };
    try {
      if (fixed) {
        await store.createRecurring({ ...base, start_date: cell.date });
        if (status !== "pendiente") {
          // El estado elegido aplica a la primera ocurrencia.
          const rec = (await store.listRecurring()).find((r) => r.court_id === cell.court.id && r.hour === cell.hour && r.start_date === cell.date);
          if (rec) await store.setOccurrenceStatus(rec.id, cell.date, status);
        }
        toast.success("Turno fijo semanal creado");
      } else {
        await store.createAdminBooking({ ...base, date: cell.date }, status);
        toast.success("Turno cargado");
      }
      reset();
      onCreated();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!cell} onOpenChange={(o) => { if (!o) { reset(); onClose(); } }}>
      <DialogContent>
        {cell && (
          <>
            <DialogHeader>
              <DialogTitle>Cargar turno manual</DialogTitle>
              <DialogDescription>{cell.court.name} · {formatLongDate(cell.date)} · {slotLabel(cell.hour)}</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label htmlFor="a-first">Nombre</Label><Input id="a-first" value={first} onChange={(e) => setFirst(e.target.value)} required /></div>
                <div className="space-y-1.5"><Label htmlFor="a-last">Apellido</Label><Input id="a-last" value={last} onChange={(e) => setLast(e.target.value)} required /></div>
              </div>
              <div className="space-y-1.5"><Label htmlFor="a-phone">WhatsApp</Label><Input id="a-phone" type="tel" placeholder="5491155551234" value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
              <div className="space-y-1.5">
                <Label htmlFor="a-status">Estado de pago</Label>
                <NativeSelect id="a-status" value={status} onChange={(e) => setStatus(e.target.value as PaymentStatus)}>
                  {PAY_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </NativeSelect>
              </div>
              <label className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors", fixed && "border-violet-300 bg-violet-50")}>
                <Checkbox checked={fixed} onCheckedChange={(v) => setFixed(v === true)} className="mt-0.5" />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-medium"><Repeat className="size-4 text-violet-600" /> Turno Fijo Semanal</span>
                  <span className="text-muted-foreground text-xs">Bloquea todos los {WEEKDAY_LABEL[weekdayOf(cell.date)]} a las {hourLabel(cell.hour)} en {cell.court.name} desde esta fecha.</span>
                </span>
              </label>
              {error && <p className="text-destructive text-sm">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Guardar turno</Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
