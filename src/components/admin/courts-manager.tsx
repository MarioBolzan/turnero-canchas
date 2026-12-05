"use client";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getStore } from "@/lib/data";
import { formatMoney } from "@/lib/dates";
import { FOOTBALL_LABEL, SURFACE_LABEL, type Court, type FootballType, type Surface } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

type Draft = Omit<Court, "id"> & { id?: string };
const EMPTY: Draft = { name: "", football_type: "F5", surface: "sintetico", covered: false, price_per_hour: 30000, active: true, sort_order: 99 };

export function CourtsManager() {
  const store = getStore();
  const [courts, setCourts] = useState<Court[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [armed, setArmed] = useState<string | null>(null);

  const load = useCallback(async () => setCourts(await store.listCourts({ includeInactive: true })), [store]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos externos
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (draft.name.trim().length < 2) return toast.error("Ingresá un nombre para la cancha");
    setSaving(true);
    try {
      await store.saveCourt({ ...draft, name: draft.name.trim(), price_per_hour: Number(draft.price_per_hour) || 0 });
      toast.success(draft.id ? "Cancha actualizada" : "Cancha creada");
      setDraft(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(c: Court, active: boolean) {
    try {
      await store.saveCourt({ ...c, active });
      toast.success(active ? `${c.name} activada` : `${c.name} desactivada`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    }
  }

  async function remove(c: Court) {
    if (armed !== c.id) return setArmed(c.id);
    try {
      await store.deleteCourt(c.id);
      toast.success("Cancha eliminada");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setArmed(null);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <CardTitle>Canchas</CardTitle>
          <CardDescription>Alta, baja, modificación y consulta. Las canchas inactivas no se muestran al público.</CardDescription>
        </div>
        <Button onClick={() => setDraft({ ...EMPTY, sort_order: (courts?.length ?? 0) + 1 })}><Plus /> Nueva cancha</Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Superficie</TableHead>
              <TableHead>Techada</TableHead>
              <TableHead>Precio/hora</TableHead>
              <TableHead>Activa</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {courts?.map((c) => (
              <TableRow key={c.id} className={c.active ? "" : "opacity-60"}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell><Badge>{FOOTBALL_LABEL[c.football_type]}</Badge></TableCell>
                <TableCell>{SURFACE_LABEL[c.surface]}</TableCell>
                <TableCell>{c.covered ? "Sí" : "No"}</TableCell>
                <TableCell className="tabular-nums">{formatMoney(c.price_per_hour)}</TableCell>
                <TableCell><Switch checked={c.active} onCheckedChange={(v) => toggle(c, v)} aria-label="Activa" /></TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => setDraft({ ...c })}><Pencil /></Button>
                    <Button size="sm" variant={armed === c.id ? "destructive" : "ghost"} className={armed === c.id ? "" : "text-destructive"} onClick={() => remove(c)}>
                      <Trash2 /> {armed === c.id ? "Confirmar" : ""}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Editar cancha" : "Nueva cancha"}</DialogTitle>
            <DialogDescription>Datos visibles en la grilla pública.</DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={save} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="c-name">Nombre</Label><Input id="c-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Cancha 4" required /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="c-type">Tipo de fútbol</Label>
                  <NativeSelect id="c-type" value={draft.football_type} onChange={(e) => setDraft({ ...draft, football_type: e.target.value as FootballType })}>
                    {Object.entries(FOOTBALL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="c-surface">Superficie</Label>
                  <NativeSelect id="c-surface" value={draft.surface} onChange={(e) => setDraft({ ...draft, surface: e.target.value as Surface })}>
                    {Object.entries(SURFACE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </NativeSelect>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label htmlFor="c-price">Precio por hora ($)</Label><Input id="c-price" type="number" min={0} step={500} value={draft.price_per_hour} onChange={(e) => setDraft({ ...draft, price_per_hour: Number(e.target.value) })} /></div>
                <div className="space-y-1.5"><Label htmlFor="c-order">Orden</Label><Input id="c-order" type="number" min={0} value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })} /></div>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3"><Label htmlFor="c-covered">Techada</Label><Switch id="c-covered" checked={draft.covered} onCheckedChange={(v) => setDraft({ ...draft, covered: v })} /></div>
              <div className="flex items-center justify-between rounded-lg border p-3"><Label htmlFor="c-active">Activa (visible al público)</Label><Switch id="c-active" checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} /></div>
              <Button type="submit" className="w-full" disabled={saving}>{saving && <Loader2 className="animate-spin" />} Guardar</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
