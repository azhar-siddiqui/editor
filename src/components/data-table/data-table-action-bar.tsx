import type { Table } from "@tanstack/react-table";
import { IconX } from "@tabler/icons-react";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber } from "@/lib/format";
import { clearSelection, getSelectedCount } from "@/lib/data-table/selection";

interface DataTableActionBarProps<TData> {
  table: Table<TData>;
  /** Actions for the selected rows, usually `DataTableActionBarAction`s. */
  children?: ReactNode;
  className?: string;
}

/**
 * Floating bar at the bottom of the grid while rows are selected: count, clear, and the screen's
 * bulk actions. Esc clears the selection (see useTableKeyboard). Pass it to `DataTable`'s
 * `actionBar` prop.
 */
export function DataTableActionBar<TData>({
  table,
  children,
  className,
}: DataTableActionBarProps<TData>) {
  const count = getSelectedCount(table);

  if (count === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
      <div
        role="toolbar"
        aria-label="Actions for selected rows"
        className={cn(
          "pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-lg bg-popover p-1.5 text-popover-foreground shadow-sm ring-1 ring-foreground/10",
          "animate-in duration-200 fade-in slide-in-from-bottom-2",
          className,
        )}
      >
        <div className="flex items-center gap-1 pl-1.5">
          <span className="text-sm whitespace-nowrap tabular-nums" aria-live="polite">
            {formatNumber(count)} selected
          </span>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Clear selection"
                  onClick={() => clearSelection(table)}
                />
              }
            >
              <IconX />
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
              Clear selection <Kbd>Esc</Kbd>
            </TooltipContent>
          </Tooltip>
        </div>
        {children && (
          <>
            <Separator orientation="vertical" className="data-vertical:h-5" />
            <div className="flex flex-wrap items-center gap-1.5">{children}</div>
          </>
        )}
      </div>
    </div>
  );
}

interface DataTableActionBarActionProps extends ComponentProps<typeof Button> {
  /** Shown in a tooltip; also the accessible name when the button is icon-only. */
  tooltip?: string;
  /** Shows a spinner and disables the button while the action runs. */
  isPending?: boolean;
}

/** A button in the action bar, with an optional tooltip and a pending state. */
export function DataTableActionBarAction({
  tooltip,
  isPending = false,
  disabled,
  children,
  size = "sm",
  variant = "secondary",
  ...props
}: DataTableActionBarActionProps) {
  const button = (
    <Button
      variant={variant}
      size={size}
      disabled={disabled || isPending}
      aria-busy={isPending || undefined}
      {...props}
    >
      {isPending && <Spinner data-icon="inline-start" />}
      {children}
    </Button>
  );
  if (!tooltip) return button;
  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
