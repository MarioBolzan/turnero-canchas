import { cn } from "@/lib/utils";
import { STATUS_LABEL, type PaymentStatus } from "@/lib/types";

export const STATUS_STYLES: Record<PaymentStatus | "fijo", { cell: string; badge: string; dot: string }> = {
  pendiente: {
    cell: "bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100",
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    dot: "bg-amber-400",
  },
  senado: {
    cell: "bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100",
    badge: "bg-blue-100 text-blue-800 border-blue-200",
    dot: "bg-blue-500",
  },
  pagado: {
    cell: "bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-500",
  },
  cancelado: {
    cell: "bg-red-50 border-red-300 text-red-900 hover:bg-red-100",
    badge: "bg-red-100 text-red-800 border-red-200",
    dot: "bg-red-500",
  },
  fijo: {
    cell: "bg-violet-50 border-violet-300 text-violet-900 hover:bg-violet-100",
    badge: "bg-violet-100 text-violet-800 border-violet-200",
    dot: "bg-violet-500",
  },
};

export function StatusBadge({ status, className }: { status: PaymentStatus | "fijo"; className?: string }) {
  const label = status === "fijo" ? "Turno Fijo" : STATUS_LABEL[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium", STATUS_STYLES[status].badge, className)}>
      <span className={cn("size-1.5 rounded-full", STATUS_STYLES[status].dot)} />
      {label}
    </span>
  );
}

export function StatusLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {(["pendiente", "senado", "pagado", "fijo"] as const).map((s) => (
        <StatusBadge key={s} status={s} />
      ))}
    </div>
  );
}
