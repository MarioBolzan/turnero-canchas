import * as React from "react";
import { cn } from "@/lib/utils";

/** Select nativo con estilo shadcn: robusto en mobile y accesible. */
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "border-input flex h-10 w-full rounded-md border bg-transparent px-3 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] md:text-sm cursor-pointer",
        className
      )}
      {...props}
    />
  );
}
export { NativeSelect };
