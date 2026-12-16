import type { Table } from "@tanstack/react-table";
import { IconFilter, IconTrash } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { DataTableFilterValue } from "@/components/data-table/data-table-filter-value";
import { ShortcutTooltip } from "@/components/data-table/data-table-shortcut";
import { DataTableSortableList } from "@/components/data-table/data-table-sortable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { shortcutTarget, TABLE_SHORTCUTS } from "@/hooks/use-table-keyboard";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  addFilter,
  getFilterableColumns,
  removeFilter,
  updateFilter,
} from "@/lib/data-table/filter-feature";
import { isFilterActive } from "@/lib/data-table/filter-fns";
import { getFilterOperators, JOIN_OPERATORS } from "@/lib/data-table/filter-operators";
import type { ColumnFilterRule, FilterOperator, JoinOperator } from "@/lib/data-table/types";
import { getColumnLabel } from "@/lib/data-table/values";

interface DataTableFilterListProps<TData> {
  table: Table<TData>;
  /** Delay before typed values apply. */
  debounceMs?: number;
}

/**
 * Notion / Airtable style filter builder: rows of [where/and/or] [column] [operator] [value],
 * drag to reorder, one and/or join for the whole list.
 */
export function DataTableFilterList<TData>({ table, debounceMs }: DataTableFilterListProps<TData>) {
  const { filters, joinOperator } = table.getState();
  const columns = getFilterableColumns(table);
  const columnItems = columns.map((column) => ({
    value: column.id,
    label: getColumnLabel(column),
  }));
  const activeCount = filters.filter(isFilterActive).length;

  const add = () => {
    const column = columns.find((c) => !filters.some((f) => f.id === c.id)) ?? columns[0];
    if (column) addFilter(table, column.id);
  };

  return (
    <Popover>
      <ShortcutTooltip label="Filter" shortcut={TABLE_SHORTCUTS.filter}>
        <PopoverTrigger
          render={<Button variant="outline" size="sm" />}
          {...shortcutTarget("filter")}
        >
          <IconFilter data-icon="inline-start" />
          Filter
          {activeCount > 0 && (
            <Badge variant="secondary" className="h-4.5 rounded-sm px-1 font-mono text-xs">
              {activeCount}
            </Badge>
          )}
        </PopoverTrigger>
      </ShortcutTooltip>
      <PopoverContent aria-label="Filters" align="start" className="w-[min(46rem,92vw)]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium">
              {filters.length > 0 ? "Filters" : "No filters applied"}
            </p>
            {filters.length === 0 && (
              <p className="text-sm text-muted-foreground">Add a filter to narrow the rows.</p>
            )}
          </div>
          {filters.length > 0 && (
            <DataTableSortableList
              items={filters}
              getId={(filter) => filter.filterId}
              onReorder={(next) => table.setFilters(next)}
              renderItem={(filter, handle) => (
                <FilterRow
                  table={table}
                  filter={filter}
                  index={filters.indexOf(filter)}
                  joinOperator={joinOperator}
                  columnItems={columnItems}
                  handle={handle}
                  debounceMs={debounceMs}
                />
              )}
            />
          )}
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={add} disabled={columns.length === 0}>
              Add filter
            </Button>
            {filters.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => table.setFilters([])}>
                Reset filters
              </Button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FilterRow<TData>({
  table,
  filter,
  index,
  joinOperator,
  columnItems,
  handle,
  debounceMs,
}: {
  table: Table<TData>;
  filter: ColumnFilterRule;
  index: number;
  joinOperator: JoinOperator;
  columnItems: { value: string; label: string }[];
  handle: ReactNode;
  debounceMs?: number;
}) {
  const column = table.getColumn(filter.id);
  const operators = getFilterOperators(filter.variant);

  return (
    <>
      {handle}
      <div className="w-16 shrink-0">
        {index === 0 ? (
          <span className="px-1 text-sm text-muted-foreground">Where</span>
        ) : index === 1 ? (
          <Select
            items={JOIN_OPERATORS}
            value={joinOperator}
            onValueChange={(value) => value !== null && table.setJoinOperator(value)}
          >
            <SelectTrigger size="sm" className="w-full" aria-label="Match all or any filters">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {JOIN_OPERATORS.map((join) => (
                <SelectItem key={join.value} value={join.value}>
                  {join.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="px-1 text-sm text-muted-foreground">
            {joinOperator === "and" ? "And" : "Or"}
          </span>
        )}
      </div>
      <Select
        items={columnItems}
        value={filter.id}
        onValueChange={(id) => id !== null && updateFilter(table, filter.filterId, { id })}
      >
        <SelectTrigger size="sm" className="w-32 shrink-0" aria-label="Filter column">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {columnItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        items={operators}
        value={filter.operator}
        onValueChange={(operator: FilterOperator | null) =>
          operator !== null && updateFilter(table, filter.filterId, { operator })
        }
      >
        <SelectTrigger size="sm" className="w-40 shrink-0" aria-label="Filter operator">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {operators.map((operator) => (
            <SelectItem key={operator.value} value={operator.value}>
              {operator.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="min-w-0 flex-1">
        {column && (
          <DataTableFilterValue
            column={column}
            filter={filter}
            debounceMs={debounceMs}
            className="w-full"
            onChange={(value) => updateFilter(table, filter.filterId, { value })}
          />
        )}
      </div>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Remove filter"
              className="shrink-0 text-muted-foreground"
              onClick={() => removeFilter(table, filter.filterId)}
            />
          }
        >
          <IconTrash />
        </TooltipTrigger>
        <TooltipContent>Remove filter</TooltipContent>
      </Tooltip>
    </>
  );
}
