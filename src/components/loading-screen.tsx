export function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="pitch-bg grid min-h-dvh place-items-center text-white">
      <div className="flex flex-col items-center gap-3">
        <span className="grid size-12 animate-bounce place-items-center rounded-full bg-white text-2xl shadow">⚽</span>
        <p className="text-sm text-white/80">{label}</p>
      </div>
    </div>
  );
}
