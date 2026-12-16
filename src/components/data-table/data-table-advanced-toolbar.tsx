import type { Table } from "@tanstack/react-table";
import { IconX } from "@tabler/icons-react";
import { cn } from "cn";
import type { ReactNode } from "react";

import { DataTableSearch } from "@/components/data-table/data-table-toolbar";
import { TOOLBAR_CLASS } from "@/components/data-table/data-table-shortcut";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { Button } from "@/components/ui/button";
import { isTableFiltered, resetTableFilters } from "@/lib/data-table/filter-feature";

interface DataTableAdvancedToolbarProps<TData> {
  table: Table<TData>;
  /** The filter and sort controls, e.g. `DataTableFilterList` + `DataTableSortList`. */
  children?: ReactNode;
  /** Controls on the right, before View. */
  actions?: ReactNode;
  showSearch?: boolean;
  searchPlaceholder?: string;
  className?: string;
}

/**
 * Layout for the advanced and command filter styles: search and your filter/sort controls on
 * the left, Reset when anything is filtered, View options on the right.
 */
export function DataTableAdvancedToolbar<TData>({
  table,
  children,
  actions,
  showSearch = true,
  searchPlaceholder,
  className,
}: DataTableAdvancedToolbarProps<TData>) {
  return (
    <div
      role="toolbar"
      aria-label="Table filters"
      aria-orientation="horizontal"
      className={cn(TOOLBAR_CLASS, className)}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {showSearch && <DataTableSearch table={table} placeholder={searchPlaceholder} />}
        {children}
        {isTableFiltered(table) && (
          <Button variant="ghost" size="sm" onClick={() => resetTableFilters(table)}>
            Reset
            <IconX data-icon="inline-end" />
          </Button>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <DataTableViewOptions table={table} />
      </div>
    </div>
  );
}
