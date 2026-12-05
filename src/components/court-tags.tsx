import { Badge } from "@/components/ui/badge";
import { FOOTBALL_LABEL, SURFACE_LABEL, type Court } from "@/lib/types";
import { formatMoney } from "@/lib/dates";
import { Sun, Umbrella } from "lucide-react";

export function CourtTags({ court, showPrice = true }: { court: Court; showPrice?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge>{FOOTBALL_LABEL[court.football_type]}</Badge>
      <Badge variant="secondary">{SURFACE_LABEL[court.surface]}</Badge>
      <Badge variant="outline">
        {court.covered ? <Umbrella /> : <Sun />}
        {court.covered ? "Techada" : "Descubierta"}
      </Badge>
      {showPrice && (
        <Badge variant="outline" className="font-semibold">
          {formatMoney(court.price_per_hour)} / hora
        </Badge>
      )}
    </div>
  );
}
