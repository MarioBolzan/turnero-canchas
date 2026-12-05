"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CircleDollarSign, Hourglass, Plus, RefreshCw, Repeat, Globe, CalendarCheck } from "lucide-react";
import { getStore } from "@/lib/data";
import { slotKey } from "@/lib/engine";
import { addDaysISO, formatLongDate, formatMoney, hourLabel, hoursRange, todayISO } from "@/lib/dates";
import type { AgendaData, AgendaEntry, ComplexSettings, Court } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLegend, STATUS_STYLES } from "@/components/status";
import { cn } from "@/lib/utils";
import { EntryDialog, NewBookingDialog } from "./slot-dialogs";

export interface CellRef {
  court: Court;
  date: string;
  hour: number;
}

export function Agenda({ settings }: { settings: ComplexSettings }) {
  const store = getStore();
  const [today] = useState(todayISO);
  const [date, setDate] = useState(today);
  const [data, setData] = useState<AgendaData | null>(null);
  const [openEntry, setOpenEntry] = useState<{ cell: CellRef; entry: AgendaEntry } | null>(null);
  const [newCell, setNewCell] = useState<CellRef | null>(null);
  const [nowHour, setNowHour] = useState(() => new Date().getHours());

  const load = useCallback(async () => {
    setData(await store.getAgenda(date));
    setNowHour(new Date().getHours());
  }, [store, date]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos externos
    load();
    const unsub = store.subscribe(load);
    const id = setInterval(load, 30_000);
    return () => {
      unsub();
      clearInterval(id);
    };
  }, [load, store]);

  const hours = hoursRange(settings.open_hour, settings.close_hour);

  const kpis = useMemo(() => {
    if (!data) return null;
    const total = data.courts.length * hours.length;
    let reserved = 0, collected = 0, pending = 0;
    for (const court of data.courts) {
      for (const h of hours) {
        const e = data.entries[slotKey(court.id, h)];
        if (!e) continue;
        reserved++;
        const status = e.kind === "booking" ? e.booking.status : "pendiente";
        if (status === "senado" || status === "pagado") collected += court.price_per_hour;
        else pending += court.price_per_hour;
      }
    }
    return { total, reserved, free: total - reserved, collected, pending, occupancy: total ? Math.round((reserved / total) * 100) : 0 };
  }, [data, hours]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" aria-label="Día anterior" onClick={() => setDate(addDaysISO(date, -1))}><ChevronLeft /></Button>
          <Button variant={date === today ? "default" : "outline"} onClick={() => setDate(today)}>Hoy</Button>
          <Button variant="outline" size="icon" aria-label="Día siguiente" onClick={() => setDate(addDaysISO(date, 1))}><ChevronRight /></Button>
          <input
            type="date"
            aria-label="Ir a fecha"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="border-input bg-card ml-1 h-9 rounded-md border px-2 text-sm shadow-xs"
          />
        </div>
        <h2 className="text-lg font-semibold">{formatLongDate(date)}</h2>
        <Button variant="ghost" size="sm" onClick={load}><RefreshCw /> Actualizar</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={CalendarCheck} label="Turnos reservados" value={kpis ? `${kpis.reserved}` : "–"} hint={kpis ? `de ${kpis.total} · ${kpis.occupancy}% ocupación` : ""} accent="text-primary" />
        <Kpi icon={Plus} label="Turnos libres" value={kpis ? `${kpis.free}` : "–"} hint="disponibles para vender" accent="text-slate-600" />
        <Kpi icon={CircleDollarSign} label="Recaudación estimada" value={kpis ? formatMoney(kpis.collected) : "–"} hint="señados + pagados" accent="text-emerald-600" />
        <Kpi icon={Hourglass} label="Pendiente de cobro" value={kpis ? formatMoney(kpis.pending) : "–"} hint="pendientes + fijos sin cobrar" accent="text-amber-600" />
      </div>

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <p className="text-sm font-medium">Agenda del día</p>
          <StatusLegend />
        </div>
        <CardContent className="p-0">
          {!data ? (
            <Skeleton className="m-4 h-96" />
          ) : data.courts.length === 0 ? (
            <p className="text-muted-foreground p-6 text-sm">No hay canchas activas. Creá una en la pestaña Canchas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="bg-card sticky left-0 z-10 w-20 border-b px-3 py-2 text-left text-xs font-medium text-muted-foreground">Hora</th>
                    {data.courts.map((c) => (
                      <th key={c.id} className="border-b px-2 py-2 text-left">
                        <div className="font-semibold">{c.name}</div>
                        <div className="text-muted-foreground text-xs font-normal">{c.football_type} · {formatMoney(c.price_per_hour)}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hours.map((h) => {
                    const past = date < today || (date === today && h < nowHour);
                    return (
                      <tr key={h} className={cn(date === today && h === nowHour && "bg-primary/5")}>
                        <td className="bg-card sticky left-0 z-10 border-b px-3 py-1.5 font-mono text-xs tabular-nums text-muted-foreground">
                          {hourLabel(h)}
                        </td>
                        {data.courts.map((court) => {
                          const entry = data.entries[slotKey(court.id, h)];
                          const cell = { court, date, hour: h };
                          return (
                            <td key={court.id} className={cn("border-b p-1", past && "opacity-60")}>
                              {entry ? (
                                <EntryCell entry={entry} onClick={() => setOpenEntry({ cell, entry })} />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setNewCell(cell)}
                                  className="text-muted-foreground/70 hover:border-primary hover:text-primary hover:bg-primary/5 flex h-12 w-full items-center justify-center gap-1 rounded-md border border-dashed text-xs transition-colors cursor-pointer"
                                >
                                  <Plus className="size-3.5" /> Libre
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <EntryDialog value={openEntry} onClose={() => setOpenEntry(null)} onChanged={load} settings={settings} />
      <NewBookingDialog cell={newCell} onClose={() => setNewCell(null)} onCreated={load} />
    </div>
  );
}

function EntryCell({ entry, onClick }: { entry: AgendaEntry; onClick: () => void }) {
  const isFixed = entry.kind === "recurring" || !!entry.booking.recurring_id;
  const style = entry.kind === "recurring" ? "fijo" : entry.booking.status;
  const person = entry.kind === "recurring" ? entry.recurring : entry.booking;
  const label = entry.kind === "recurring" ? "Turno fijo" : { pendiente: "Pendiente", senado: "Señado", pagado: "Pagado", cancelado: "Cancelado" }[entry.booking.status];
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex h-12 w-full flex-col justify-center rounded-md border-l-4 border px-2 text-left transition-colors cursor-pointer", STATUS_STYLES[style].cell)}
    >
      <span className="flex items-center gap-1 truncate text-xs font-semibold">
        {isFixed && <Repeat className="size-3 shrink-0" />}
        {entry.kind === "booking" && entry.booking.source === "web" && <Globe className="size-3 shrink-0" />}
        <span className="truncate">{person.first_name} {person.last_name}</span>
      </span>
      <span className="text-[11px] opacity-80">{label}</span>
    </button>
  );
}

function Kpi({ icon: Icon, label, value, hint, accent }: { icon: React.ElementType; label: string; value: string; hint: string; accent: string }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="px-4">
        <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium"><Icon className={cn("size-4", accent)} />{label}</div>
        <div className={cn("mt-1 text-2xl font-bold tabular-nums", accent)}>{value}</div>
        <div className="text-muted-foreground text-xs">{hint}</div>
      </CardContent>
    </Card>
  );
}
