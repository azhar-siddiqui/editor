import type { Column, Table } from "@tanstack/react-table";
import {
  IconArrowDown,
  IconArrowUp,
  IconArrowsHorizontal,
  IconEyeOff,
  IconPinned,
  IconPinnedOff,
  IconSelector,
  IconX,
} from "@tabler/icons-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DataTableColumnHeaderProps<TData, TValue> {
  column: Column<TData, TValue>;
  /** Lets the menu offer "Reset width" only for columns the user resized. */
  table?: Table<TData>;
  /** Defaults to `meta.label`, then the column id. */
  label?: string;
  className?: string;
}

/**
 * Column title with a menu to sort, pin, reset its width and hide. Shift-select a sort to add it
 * to the others.
 */
export function DataTableColumnHeader<TData, TValue>({
  column,
  table,
  label,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  const title = label ?? column.columnDef.meta?.label ?? column.id;
  const canSort = column.getCanSort();
  const canPin = column.getCanPin();
  const canHide = column.getCanHide();
  const isResized =
    column.getCanResize() && table?.getState().columnSizing[column.id] !== undefined;
  const alignRight = column.columnDef.meta?.align === "right";

  if (!canSort && !canPin && !canHide && !isResized) {
    return <span className={cn("truncate", className)}>{title}</span>;
  }

  const sorted = column.getIsSorted();
  const sortIndex = column.getSortIndex();
  const isMultiSorted = sorted !== false && sortIndex > 0;
  const pinned = column.getIsPinned();
  const SortIcon =
    sorted === "asc" ? IconArrowUp : sorted === "desc" ? IconArrowDown : IconSelector;

  return (
    <div className={cn("flex min-w-0", alignRight && "justify-end", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "-mx-2 min-w-0 text-muted-foreground aria-expanded:text-foreground",
                sorted !== false && "text-foreground",
              )}
            />
          }
        >
          <span className="truncate">{title}</span>
          {canSort && (
            <span className="flex items-center text-muted-foreground">
              <SortIcon aria-hidden />
              {isMultiSorted && (
                <span className="text-xs tabular-nums" aria-hidden>
                  {sortIndex + 1}
                </span>
              )}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={alignRight ? "end" : "start"} className="w-44">
          {canSort && (
            <>
              <DropdownMenuItem onClick={(event) => column.toggleSorting(false, event.shiftKey)}>
                <IconArrowUp />
                Sort ascending
              </DropdownMenuItem>
              <DropdownMenuItem onClick={(event) => column.toggleSorting(true, event.shiftKey)}>
                <IconArrowDown />
                Sort descending
              </DropdownMenuItem>
              {sorted !== false && (
                <DropdownMenuItem onClick={() => column.clearSorting()}>
                  <IconX />
                  Clear sort
                </DropdownMenuItem>
              )}
            </>
          )}
          {canPin && (
            <>
              {canSort && <DropdownMenuSeparator />}
              {pinned !== "left" && (
                <DropdownMenuItem onClick={() => column.pin("left")}>
                  <IconPinned />
                  Pin left
                </DropdownMenuItem>
              )}
              {pinned !== "right" && (
                <DropdownMenuItem onClick={() => column.pin("right")}>
                  <IconPinned />
                  Pin right
                </DropdownMenuItem>
              )}
              {pinned !== false && (
                <DropdownMenuItem onClick={() => column.pin(false)}>
                  <IconPinnedOff />
                  Unpin
                </DropdownMenuItem>
              )}
            </>
          )}
          {isResized && (
            <>
              {(canSort || canPin) && <DropdownMenuSeparator />}
              <DropdownMenuItem onClick={() => column.resetSize()}>
                <IconArrowsHorizontal />
                Reset width
              </DropdownMenuItem>
            </>
          )}
          {canHide && (
            <>
              {(canSort || canPin || isResized) && <DropdownMenuSeparator />}
              <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
                <IconEyeOff />
                Hide column
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
