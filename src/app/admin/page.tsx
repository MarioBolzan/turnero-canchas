import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminApp } from "@/components/admin/admin-app";
import { LoadingScreen } from "@/components/loading-screen";

export const metadata: Metadata = { title: "Panel de administración · Turnero de Canchas" };

export default function AdminPage() {
  return (
    <Suspense fallback={<LoadingScreen label="Cargando panel…" />}>
      <AdminApp />
    </Suspense>
  );
}
