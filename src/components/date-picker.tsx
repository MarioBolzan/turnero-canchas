"use client";
import { CalendarDays } from "lucide-react";
import { addDaysISO, formatShortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Chips Hoy / Mañana / próximos días + selector de calendario nativo. */
export function DateChips({
  value,
  today,
  onChange,
  days = 7,
  allowPast = false,
}: {
  value: string;
  today: string;
  onChange: (d: string) => void;
  days?: number;
  allowPast?: boolean;
}) {
  const list = Array.from({ length: days }, (_, i) => addDaysISO(today, i));
  const label = (d: string, i: number) => (i === 0 ? "Hoy" : i === 1 ? "Mañana" : formatShortDate(d));
  const inList = list.includes(value);
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {list.map((d, i) => (
        <button
          key={d}
          type="button"
          onClick={() => onChange(d)}
          className={cn(
            "shrink-0 rounded-full border px-4 py-2 text-sm font-medium capitalize transition-colors cursor-pointer",
            value === d ? "bg-primary text-primary-foreground border-primary shadow" : "bg-card hover:bg-accent"
          )}
        >
          {label(d, i)}
        </button>
      ))}
      <label
        className={cn(
          "relative flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium cursor-pointer",
          !inList ? "bg-primary text-primary-foreground border-primary shadow" : "bg-card hover:bg-accent"
        )}
      >
        <CalendarDays className="size-4" />
        <span className={!inList ? "capitalize" : ""}>{!inList ? formatShortDate(value) : "Otra fecha"}</span>
        <input
          type="date"
          aria-label="Elegir fecha"
          className="absolute inset-0 opacity-0 cursor-pointer"
          value={value}
          min={allowPast ? undefined : today}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
        />
      </label>
    </div>
  );
}
