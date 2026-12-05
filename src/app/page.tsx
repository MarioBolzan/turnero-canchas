import { Suspense } from "react";
import { PublicApp } from "@/components/public/public-app";
import { LoadingScreen } from "@/components/loading-screen";

export default function Home() {
  return (
    <Suspense fallback={<LoadingScreen label="Cargando turnos disponibles…" />}>
      <PublicApp />
    </Suspense>
  );
}
