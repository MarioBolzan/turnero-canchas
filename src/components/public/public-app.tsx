"use client";
import { use, useCallback, useEffect, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { Clock, MapPin, MessageCircle, ShieldCheck, Lock, Info } from "lucide-react";
import { getStore } from "@/lib/data";
import { slotKey } from "@/lib/engine";
import { hourLabel, hoursRange, todayISO, formatLongDate } from "@/lib/dates";
import { waLink } from "@/lib/whatsapp";
import type { ComplexSettings, Court } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CourtTags } from "@/components/court-tags";
import { DateChips } from "@/components/date-picker";
import { BookingDialog, type SlotSelection } from "./booking-dialog";
import { cn } from "@/lib/utils";

export function PublicApp() {
  use(browser("Las reservas y la fecha de hoy se calculan en el navegador."));
  const store = getStore();
  const [today] = useState(todayISO);
  const [date, setDate] = useState(today);
  const [settings, setSettings] = useState<ComplexSettings | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [occupied, setOccupied] = useState<Set<string> | null>(null);
  const [nowHour, setNowHour] = useState(() => new Date().getHours());
  const [selection, setSelection] = useState<SlotSelection | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [s, c, o] = await Promise.all([store.getSettings(), store.listCourts(), store.getOccupied(date)]);
      setSettings(s);
      setCourts(c);
      setOccupied(o);
      setNowHour(new Date().getHours());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la información.");
    }
  }, [store, date]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos externos
    refresh();
    const unsub = store.subscribe(refresh);
    const id = setInterval(refresh, 60_000);
    return () => {
      unsub();
      clearInterval(id);
    };
  }, [refresh, store]);

  const hours = settings ? hoursRange(settings.open_hour, settings.close_hour) : [];

  return (
    <div className="min-h-dvh pb-16">
      <header className="pitch-bg text-white">
        <div className="mx-auto max-w-6xl px-4 pt-5 pb-10 sm:pt-8 sm:pb-14">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold tracking-wide uppercase opacity-90">
              <span className="grid size-8 place-items-center rounded-full bg-white text-lg text-emerald-700 shadow">⚽</span>
              Turnero online
            </div>
            <Link href="/admin" className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium backdrop-blur hover:bg-white/20">
              <Lock className="size-3.5" /> Admin
            </Link>
          </div>
          {settings ? (
            <>
              <h1 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-5xl">{settings.name}</h1>
              <p className="mt-2 max-w-xl text-white/80">Reservá tu cancha en segundos. Sin registrarte, sin vueltas.</p>
              <div className="mt-5 flex flex-wrap gap-2 text-sm">
                <span className="flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5"><MapPin className="size-4" />{settings.address}</span>
                <span className="flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5"><Clock className="size-4" />{hourLabel(settings.open_hour)} a {hourLabel(settings.close_hour)}</span>
                <a href={waLink(settings.whatsapp)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 font-medium hover:bg-[#1ebe5a]">
                  <MessageCircle className="size-4" />WhatsApp
                </a>
              </div>
            </>
          ) : (
            <div className="mt-6 space-y-3"><Skeleton className="h-10 w-72 bg-white/20" /><Skeleton className="h-5 w-96 max-w-full bg-white/20" /></div>
          )}
        </div>
      </header>

      <main className="mx-auto -mt-6 max-w-6xl space-y-6 px-4">
        <Card className="gap-4 py-4">
          <CardContent className="space-y-3 px-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-muted-foreground text-xs font-medium uppercase">Elegí el día</p>
                <p className="text-lg font-semibold">{formatLongDate(date)}</p>
              </div>
              <div className="text-muted-foreground flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5"><span className="size-3 rounded border-2 border-primary bg-primary/10" />Disponible</span>
                <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-muted-foreground/30" />Ocupado</span>
              </div>
            </div>
            <DateChips value={date} today={today} onChange={(d) => { setOccupied(null); setDate(d); }} />
          </CardContent>
        </Card>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><Info className="size-4" />{error}</div>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          {!occupied || !settings
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-xl" />)
            : courts.length === 0
              ? <p className="text-muted-foreground">No hay canchas habilitadas por el momento.</p>
              : courts.map((court) => {
                  const free = hours.filter((h) => !occupied.has(slotKey(court.id, h)) && !(date === today && h <= nowHour)).length;
                  return (
                    <Card key={court.id} className="gap-4 overflow-hidden pt-0">
                      <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-lime-400" />
                      <CardHeader className="gap-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-xl">{court.name}</CardTitle>
                          <span className={cn("text-xs font-medium", free ? "text-primary" : "text-muted-foreground")}>
                            {free ? `${free} turnos libres` : "Sin turnos libres"}
                          </span>
                        </div>
                        <CourtTags court={court} />
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {hours.filter((h) => !(date === today && h <= nowHour)).length === 0 && (
                            <p className="text-muted-foreground col-span-full py-4 text-center text-sm">No quedan turnos para hoy. ¡Probá mañana!</p>
                          )}
                          {hours.filter((h) => !(date === today && h <= nowHour)).map((h) => {
                            const taken = occupied.has(slotKey(court.id, h));
                            const disabled = taken;
                            return (
                              <button
                                key={h}
                                type="button"
                                disabled={disabled}
                                onClick={() => setSelection({ court, date, hour: h })}
                                className={cn(
                                  "rounded-lg border-2 px-1 py-2 text-sm font-semibold tabular-nums transition-all",
                                  disabled
                                    ? "bg-muted text-muted-foreground/60 border-transparent cursor-not-allowed"
                                    : "border-primary/70 bg-primary/5 text-primary hover:bg-primary hover:text-primary-foreground active:scale-95 cursor-pointer"
                                )}
                              >
                                {hourLabel(h)}
                                <span className="block text-[10px] font-normal">{taken ? "Ocupado" : "Libre"}</span>
                              </button>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
        </div>

        <div className="text-muted-foreground flex items-center justify-center gap-2 pt-4 text-xs">
          <ShieldCheck className="size-4" /> Turnos de 1 hora · Confirmación por WhatsApp
          {store.mode === "demo" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Modo demo</span>}
        </div>
      </main>

      {settings && (
        <BookingDialog
          selection={selection}
          settings={settings}
          onClose={() => setSelection(null)}
          onBooked={refresh}
        />
      )}
    </div>
  );
}
