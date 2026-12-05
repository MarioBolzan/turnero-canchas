"use client";
import { useCallback, useEffect, useState } from "react";
import { MessageCircle, Repeat, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getStore } from "@/lib/data";
import { formatShortDate, hourLabel, todayISO } from "@/lib/dates";
import { waLink } from "@/lib/whatsapp";
import { WEEKDAY_LABEL, type Court, type RecurringBooking } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function RecurringList() {
  const store = getStore();
  const [items, setItems] = useState<RecurringBooking[] | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [armed, setArmed] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [r, c] = await Promise.all([store.listRecurring(), store.listCourts({ includeInactive: true })]);
    setItems([...r].sort((a, b) => a.weekday - b.weekday || a.hour - b.hour));
    setCourts(c);
  }, [store]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos externos
    load();
    return store.subscribe(load);
  }, [load, store]);

  const courtName = (id: string) => courts.find((c) => c.id === id)?.name ?? "—";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Repeat className="size-5 text-violet-600" /> Turnos fijos semanales</CardTitle>
        <CardDescription>Para crear uno, hacé clic en un horario libre de la agenda y marcá “Turno Fijo Semanal”. Para liberar una fecha puntual, abrilo desde la agenda.</CardDescription>
      </CardHeader>
      <CardContent>
        {!items ? null : items.length === 0 ? (
          <p className="text-muted-foreground text-sm">No hay turnos fijos activos.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Día y hora</TableHead>
                <TableHead>Cancha</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium capitalize">{WEEKDAY_LABEL[r.weekday]} {hourLabel(r.hour)}</TableCell>
                  <TableCell>{courtName(r.court_id)}</TableCell>
                  <TableCell>{r.first_name} {r.last_name}</TableCell>
                  <TableCell className="capitalize">{formatShortDate(r.start_date)}{r.end_date ? ` → ${formatShortDate(r.end_date)}` : ""}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button asChild size="icon" variant="ghost" aria-label="WhatsApp">
                        <a href={waLink(r.whatsapp)} target="_blank" rel="noreferrer"><MessageCircle className="text-[#25D366]" /></a>
                      </Button>
                      <Button
                        size="sm"
                        variant={armed === r.id ? "destructive" : "ghost"}
                        className={armed === r.id ? "" : "text-destructive"}
                        onClick={async () => {
                          if (armed !== r.id) return setArmed(r.id);
                          try {
                            await store.endRecurring(r.id, todayISO());
                            toast.success("Turno fijo dado de baja");
                            load();
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "Error");
                          } finally {
                            setArmed(null);
                          }
                        }}
                      >
                        <Trash2 /> {armed === r.id ? "Confirmar baja" : "Dar de baja"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
