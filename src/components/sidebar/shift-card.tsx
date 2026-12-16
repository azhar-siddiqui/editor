import { IconLockOpen } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";

// Sample shift. Replace with the live register session.
export const SHIFT = { openedAt: "8:00 AM", cashInDrawer: 1240.5, sales: 359 };

/** Current register shift, shown above the user menu. Hidden when the sidebar is icon-only. */
export function ShiftCard() {
  return (
    // The tint over the sidebar needs a lighter touch in dark mode.
    // oxlint-disable-next-line design/no-dark-variant
    <div className="grid gap-3 rounded-lg border border-sidebar-border bg-background/60 p-3 text-xs group-data-[collapsible=icon]:hidden dark:bg-background/30">
      <div className="flex items-center gap-2">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        <span className="font-medium text-foreground">Register open</span>
        <span className="ml-auto text-muted-foreground">since {SHIFT.openedAt}</span>
      </div>
      <div className="flex items-end justify-between">
        <div className="grid gap-0.5">
          <span className="text-muted-foreground">Cash in drawer</span>
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {formatCurrency(SHIFT.cashInDrawer)}
          </span>
        </div>
        <div className="grid gap-0.5 text-right">
          <span className="text-muted-foreground">Sales</span>
          <span className="text-sm font-semibold text-foreground tabular-nums">{SHIFT.sales}</span>
        </div>
      </div>
      <Button variant="outline" size="sm" className="w-full">
        <IconLockOpen data-icon="inline-start" />
        Close shift
      </Button>
    </div>
  );
}
