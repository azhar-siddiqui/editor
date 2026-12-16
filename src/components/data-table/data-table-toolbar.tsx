import type { Column, Table } from "@tanstack/react-table";
import { IconSearch, IconX } from "@tabler/icons-react";
import { cn } from "cn";
import { useState, type ReactNode } from "react";

import { DataTableDateFilter } from "@/components/data-table/data-table-date-filter";
import { DataTableFacetedFilter } from "@/components/data-table/data-table-faceted-filter";
import { DataTableSliderFilter } from "@/components/data-table/data-table-slider-filter";
import { ShortcutKbd, TOOLBAR_CLASS } from "@/components/data-table/data-table-shortcut";
import { DataTableSortList } from "@/components/data-table/data-table-sort-list";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { shortcutTarget, TABLE_SHORTCUTS } from "@/hooks/use-table-keyboard";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { isTableFiltered, resetTableFilters } from "@/lib/data-table/filter-feature";

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  /** Extra controls on the right, before Sort and View. */
  children?: ReactNode;
  searchPlaceholder?: string;
  /** Delay before typing in the search applies. */
  debounceMs?: number;
  /** Hide the Sort button, e.g. when sorting from the column headers is enough. */
  showSortList?: boolean;
  className?: string;
}

/** The filter control for a column, chosen from `meta.variant`. Text columns use the search. */
function ColumnFilter<TData>({ table, column }: { table: Table<TData>; column: Column<TData> }) {
  switch (column.columnDef.meta?.variant) {
    case "select":
    case "multiSelect":
    case "boolean":
      return <DataTableFacetedFilter table={table} column={column} />;
    case "date":
    case "dateRange":
      return <DataTableDateFilter table={table} column={column} />;
    case "number":
    case "range":
      return <DataTableSliderFilter table={table} column={column} />;
    case "text":
    case undefined:
      return null;
  }
}

/**
 * Plain toolbar: search, one filter per filterable column (from `meta.variant`), Reset,
 * then Sort and View on the right.
 */
export function DataTableToolbar<TData>({
  table,
  children,
  searchPlaceholder = "Search…",
  debounceMs = 300,
  showSortList = true,
  className,
}: DataTableToolbarProps<TData>) {
  const filterable = table
    .getAllLeafColumns()
    .filter((column) => column.getCanFilter() && column.columnDef.meta?.variant);
  const isFiltered = isTableFiltered(table);

  return (
    <div
      role="toolbar"
      aria-label="Table filters"
      aria-orientation="horizontal"
      className={cn(TOOLBAR_CLASS, className)}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <DataTableSearch table={table} placeholder={searchPlaceholder} debounceMs={debounceMs} />
        {filterable.map((column) => (
          <ColumnFilter key={column.id} table={table} column={column} />
        ))}
        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={() => resetTableFilters(table)}>
            Reset
            <IconX data-icon="inline-end" />
          </Button>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {children}
        {showSortList && <DataTableSortList table={table} />}
        <DataTableViewOptions table={table} />
      </div>
    </div>
  );
}

/** Search box bound to the table's global filter; applies after typing stops. */
export function DataTableSearch<TData>({
  table,
  placeholder = "Search…",
  debounceMs = 300,
}: {
  table: Table<TData>;
  placeholder?: string;
  debounceMs?: number;
}) {
  const globalFilter = table.getState().globalFilter as unknown;
  const applied = typeof globalFilter === "string" ? globalFilter : "";

  // Local while typing; follows the applied search when it changes elsewhere (e.g. Reset).
  const [text, setText] = useState(applied);
  const [lastApplied, setLastApplied] = useState(applied);
  if (applied !== lastApplied) {
    setLastApplied(applied);
    setText(applied);
  }

  const commit = useDebouncedCallback((value: string) => table.setGlobalFilter(value), debounceMs);

  return (
    <InputGroup className="w-56 @max-3xl/toolbar:w-44">
      <InputGroupAddon>
        <IconSearch />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label="Search rows"
        aria-keyshortcuts="Control+F Meta+F"
        {...shortcutTarget("search")}
        placeholder={placeholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          commit(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && text) {
            event.stopPropagation();
            setText("");
            commit(""); // Drops a pending search so it can't re-apply.
            table.setGlobalFilter("");
          }
        }}
      />
      {!text && (
        <InputGroupAddon align="inline-end" aria-hidden className="@max-3xl/toolbar:hidden">
          <ShortcutKbd shortcut={TABLE_SHORTCUTS.search} />
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
