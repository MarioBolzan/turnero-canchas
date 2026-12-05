"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Lock, Zap } from "lucide-react";
import { getStore } from "@/lib/data";
import { DEMO_CREDENTIALS } from "@/lib/local-store";
import type { AdminUser } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginCard({ onLogin }: { onLogin: (u: AdminUser) => void }) {
  const store = getStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function login(e?: string, p?: string) {
    setLoading(true);
    setError(null);
    try {
      await store.signIn(e ?? email, p ?? password);
      const u = await store.getUser();
      if (u) onLogin(u);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pitch-bg grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="bg-primary/10 text-primary mx-auto mb-2 grid size-12 place-items-center rounded-full"><Lock className="size-5" /></div>
          <CardTitle className="text-xl">Acceso administrador</CardTitle>
          <CardDescription>Gestioná turnos, pagos y canchas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="space-y-3"
            onSubmit={(ev) => {
              ev.preventDefault();
              login();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="animate-spin" />} Ingresar
            </Button>
          </form>
          {store.mode === "demo" && (
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p><b>Modo demo:</b> los datos se guardan en este navegador.</p>
              <p className="font-mono text-xs">{DEMO_CREDENTIALS.email} / {DEMO_CREDENTIALS.password}</p>
              <Button
                variant="outline"
                className="w-full border-amber-300 bg-white"
                disabled={loading}
                onClick={() => {
                  setEmail(DEMO_CREDENTIALS.email);
                  setPassword(DEMO_CREDENTIALS.password);
                  login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
                }}
              >
                <Zap /> Acceso rápido demo
              </Button>
            </div>
          )}
          <Link href="/" className="text-muted-foreground flex items-center justify-center gap-1 text-sm hover:underline">
            <ArrowLeft className="size-4" /> Volver al sitio
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
