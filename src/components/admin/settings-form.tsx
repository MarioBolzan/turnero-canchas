"use client";
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { getStore } from "@/lib/data";
import { hourLabel } from "@/lib/dates";
import { normalizePhone } from "@/lib/whatsapp";
import type { ComplexSettings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";

export function SettingsForm({ settings, onSaved }: { settings: ComplexSettings; onSaved: (s: ComplexSettings) => void }) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (form.close_hour <= form.open_hour) return toast.error("El cierre debe ser posterior a la apertura");
    const next = { ...form, whatsapp: normalizePhone(form.whatsapp) };
    setSaving(true);
    try {
      await getStore().updateSettings(next);
      onSaved(next);
      toast.success("Configuración guardada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración del complejo</CardTitle>
        <CardDescription>Estos datos aparecen en el encabezado público y en los mensajes de WhatsApp.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="s-name">Nombre</Label><Input id="s-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="s-address">Dirección</Label><Input id="s-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="s-wa">WhatsApp receptor de reservas</Label>
            <Input id="s-wa" type="tel" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="5491112345678" required />
            <p className="text-muted-foreground text-xs">Formato internacional sin “+” ni espacios. Ej. Argentina: 549 + característica + número.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-open">Apertura</Label>
            <NativeSelect id="s-open" value={form.open_hour} onChange={(e) => setForm({ ...form, open_hour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-close">Cierre</Label>
            <NativeSelect id="s-close" value={form.close_hour} onChange={(e) => setForm({ ...form, close_hour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => <option key={h} value={h}>{h === 24 ? "00:00 (medianoche)" : hourLabel(h)}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="s-hint">Mensaje de seña (opcional)</Label><Input id="s-hint" value={form.deposit_hint ?? ""} onChange={(e) => setForm({ ...form, deposit_hint: e.target.value })} placeholder="Ej: Señá el 30% por transferencia al alias EL.PREDIO" /></div>
          <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Save />} Guardar cambios</Button></div>
        </form>
      </CardContent>
    </Card>
  );
}
