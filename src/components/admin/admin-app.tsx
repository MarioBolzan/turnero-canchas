"use client";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { CalendarClock, ExternalLink, LogOut, MapPinned, Repeat, RotateCcw, Settings } from "lucide-react";
import { toast } from "sonner";
import { getStore } from "@/lib/data";
import type { AdminUser } from "@/lib/store";
import type { ComplexSettings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginCard } from "./login-card";
import { Agenda } from "./agenda";
import { CourtsManager } from "./courts-manager";
import { SettingsForm } from "./settings-form";
import { RecurringList } from "./recurring-list";

export function AdminApp() {
  use(browser("La sesión del administrador vive en el navegador."));
  const store = getStore();
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined);
  const [settings, setSettings] = useState<ComplexSettings | null>(null);

  useEffect(() => {
    store.getUser().then(setUser);
  }, [store]);

  useEffect(() => {
    if (user) store.getSettings().then(setSettings).catch(() => {});
  }, [user, store]);

  if (user === undefined) return <div className="mx-auto max-w-6xl p-6"><Skeleton className="h-96" /></div>;
  if (!user) return <LoginCard onLogin={setUser} />;

  return (
    <div className="min-h-dvh bg-muted/40">
      <header className="pitch-bg sticky top-0 z-30 text-white shadow">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-white/70">Panel de administración</p>
            <h1 className="truncate text-lg font-bold">{settings?.name ?? "…"}</h1>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`hidden rounded-full px-2.5 py-1 text-xs font-medium sm:inline ${store.mode === "demo" ? "bg-amber-300 text-amber-950" : "bg-white/20"}`}>
              {store.mode === "demo" ? "Modo demo (local)" : "Supabase"}
            </span>
            <Button asChild variant="ghost" size="sm" className="text-white hover:bg-white/15 hover:text-white">
              <Link href="/" target="_blank"><ExternalLink /> <span className="hidden sm:inline">Sitio público</span></Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/15 hover:text-white"
              onClick={async () => {
                await store.signOut();
                setUser(null);
              }}
            >
              <LogOut /> <span className="hidden sm:inline">Salir</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-4">
        <Tabs defaultValue="agenda">
          <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
            <TabsList>
              <TabsTrigger value="agenda"><CalendarClock /> Agenda</TabsTrigger>
              <TabsTrigger value="fijos"><Repeat /> Turnos fijos</TabsTrigger>
              <TabsTrigger value="canchas"><MapPinned /> Canchas</TabsTrigger>
              <TabsTrigger value="config"><Settings /> Complejo</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="agenda">{settings && <Agenda settings={settings} />}</TabsContent>
          <TabsContent value="fijos"><RecurringList /></TabsContent>
          <TabsContent value="canchas"><CourtsManager /></TabsContent>
          <TabsContent value="config">
            {settings && <SettingsForm settings={settings} onSaved={setSettings} />}
            {store.resetDemo && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-card p-4">
                <div>
                  <p className="font-medium">Restablecer datos de demostración</p>
                  <p className="text-muted-foreground text-sm">Vuelve a cargar el complejo, canchas y turnos de ejemplo (solo modo demo).</p>
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    await store.resetDemo?.();
                    setSettings(await store.getSettings());
                    toast.success("Datos de demo restablecidos");
                  }}
                >
                  <RotateCcw /> Restablecer
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
