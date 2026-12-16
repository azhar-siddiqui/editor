import type { Column, Table } from "@tanstack/react-table";
import { IconArrowLeft, IconFilter, IconPlus, IconX } from "@tabler/icons-react";
import { useState } from "react";

import {
  DataTableFilterValue,
  describeFilterValue,
} from "@/components/data-table/data-table-filter-value";
import { ShortcutTooltip } from "@/components/data-table/data-table-shortcut";
import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  createFilterId,
  getFilterableColumns,
  removeFilter,
  updateFilter,
} from "@/lib/data-table/filter-feature";
import { getFilterOperators } from "@/lib/data-table/filter-operators";
import type { ColumnFilterRule, FilterOperator } from "@/lib/data-table/types";
import { formatNumber } from "@/lib/format";
import { getColumnLabel } from "@/lib/data-table/values";

const JOIN_ITEMS = [
  { value: "and", label: "Match all" },
  { value: "or", label: "Match any" },
];

const PICKS_VALUE_IN_MENU = new Set(["select", "multiSelect", "boolean"]);

interface DataTableFilterMenuProps<TData> {
  table: Table<TData>;
  /** Delay before typed values apply. */
  debounceMs?: number;
}

/**
 * Linear style filters: "Filter" opens a command palette to pick a column, then a value.
 * Each filter shows as a chip whose operator and value can be edited in place.
 */
export function DataTableFilterMenu<TData>({ table, debounceMs }: DataTableFilterMenuProps<TData>) {
  const { filters, joinOperator } = table.getState();
  const [open, setOpen] = useState(false);
  const [columnId, setColumnId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // A chip whose value editor should open right away (after picking a column without options).
  const [editingId, setEditingId] = useState<string | null>(null);

  const columns = getFilterableColumns(table);
  const column = columnId ? table.getColumn(columnId) : undefined;

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setColumnId(null);
      setSearch("");
    }
  };

  const pickColumn = (picked: Column<TData>) => {
    const variant = picked.columnDef.meta?.variant ?? "text";
    if (PICKS_VALUE_IN_MENU.has(variant)) {
      setColumnId(picked.id);
      setSearch("");
      return;
    }
    const rule = addFilter(table, picked.id);
    onOpenChange(false);
    setEditingId(rule.filterId);
  };

  const pickValue = (picked: Column<TData>, value: string) => {
    const variant = picked.columnDef.meta?.variant ?? "multiSelect";
    const isBoolean = variant === "boolean";
    table.setFilters((current) => [
      ...current,
      {
        id: picked.id,
        filterId: createFilterId(),
        variant,
        operator: isBoolean ? "eq" : "inArray",
        value: isBoolean ? value : [value],
      },
    ]);
    onOpenChange(false);
  };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {filters.length > 1 && (
        <Select
          items={JOIN_ITEMS}
          value={joinOperator}
          onValueChange={(value) => value !== null && table.setJoinOperator(value)}
        >
          <SelectTrigger size="sm" aria-label="Match all or any filters">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {JOIN_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {filters.map((filter) => (
        <FilterChip
          key={filter.filterId}
          table={table}
          filter={filter}
          debounceMs={debounceMs}
          editing={editingId === filter.filterId}
          onEditingChange={(editing) => setEditingId(editing ? filter.filterId : null)}
        />
      ))}
      <Popover open={open} onOpenChange={onOpenChange}>
        <ShortcutTooltip label="Add filter" shortcut={TABLE_SHORTCUTS.filter}>
          <PopoverTrigger
            render={<Button variant="outline" size="sm" className="border-dashed" />}
            {...shortcutTarget("filter")}
          >
            {filters.length > 0 ? (
              <IconPlus data-icon="inline-start" />
            ) : (
              <IconFilter data-icon="inline-start" />
            )}
            Filter
          </PopoverTrigger>
        </ShortcutTooltip>
        <PopoverContent aria-label="Add filter" align="start" className="w-60 p-0">
          <Command>
            <CommandInput
              placeholder={column ? `${getColumnLabel(column)}…` : "Filter by…"}
              aria-label={column ? `Search ${getColumnLabel(column)} values` : "Search columns"}
              value={search}
              onValueChange={setSearch}
              onKeyDown={(event) => {
                // Backspace on an empty search goes back to the column list.
                if (event.key === "Backspace" && !search && column) setColumnId(null);
              }}
            />
            <CommandList>
              <CommandEmpty>Nothing found.</CommandEmpty>
              {column ? (
                <CommandGroup heading={getColumnLabel(column)}>
                  <CommandItem onSelect={() => setColumnId(null)} value="__back">
                    <IconArrowLeft className="text-muted-foreground" />
                    All columns
                  </CommandItem>
                  {(column.columnDef.meta?.options ?? []).map((option) => {
                    const count = column.getFacetedUniqueValues().get(option.value);
                    return (
                      <CommandItem
                        key={option.value}
                        value={option.label}
                        onSelect={() => pickValue(column, option.value)}
                      >
                        {option.icon && <option.icon className="text-muted-foreground" />}
                        <span className="flex-1 truncate">{option.label}</span>
                        {count !== undefined && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatNumber(count)}
                          </span>
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ) : (
                <CommandGroup>
                  {columns.map((option) => {
                    const ColumnIcon = option.columnDef.meta?.icon;
                    return (
                      <CommandItem
                        key={option.id}
                        value={getColumnLabel(option)}
                        onSelect={() => pickColumn(option)}
                      >
                        {ColumnIcon && <ColumnIcon className="text-muted-foreground" />}
                        <span className="flex-1 truncate">{getColumnLabel(option)}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function FilterChip<TData>({
  table,
  filter,
  debounceMs,
  editing,
  onEditingChange,
}: {
  table: Table<TData>;
  filter: ColumnFilterRule;
  debounceMs?: number;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  const column = table.getColumn(filter.id);
  if (!column) return null;

  const label = getColumnLabel(column);
  const operators = getFilterOperators(filter.variant);
  const operatorLabel =
    operators.find((operator) => operator.value === filter.operator)?.label ?? filter.operator;
  const summary = describeFilterValue(column, filter);
  const needsValue = filter.operator !== "isEmpty" && filter.operator !== "isNotEmpty";
  const ColumnIcon = column.columnDef.meta?.icon;
  const usesInlinePicker =
    filter.variant !== "text" && filter.variant !== "number" && filter.variant !== "range";

  return (
    <ButtonGroup aria-label={`Filter: ${label} ${operatorLabel.toLowerCase()} ${summary}`}>
      <ButtonGroupText className="gap-1.5 px-2">
        {ColumnIcon && <ColumnIcon className="size-3.5 text-muted-foreground" />}
        {label}
      </ButtonGroupText>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="font-normal text-muted-foreground"
              aria-label={`${label} operator: ${operatorLabel}`}
            />
          }
        >
          {operatorLabel.toLowerCase()}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          <DropdownMenuRadioGroup
            value={filter.operator}
            onValueChange={(operator: FilterOperator) =>
              updateFilter(table, filter.filterId, { operator })
            }
          >
            {operators.map((operator) => (
              <DropdownMenuRadioItem key={operator.value} value={operator.value} closeOnClick>
                {operator.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {needsValue && (
        <Popover open={editing} onOpenChange={onEditingChange}>
          <PopoverTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                className="max-w-56 font-normal"
                aria-label={`${label} value: ${summary || "not set"}`}
              />
            }
          >
            <span className={summary ? "truncate tabular-nums" : "text-muted-foreground"}>
              {summary || "Pick a value…"}
            </span>
          </PopoverTrigger>
          <PopoverContent
            aria-label={`Filter ${label}`}
            align="start"
            className={usesInlinePicker ? "w-auto p-0" : "w-72"}
          >
            <DataTableFilterValue
              column={column}
              filter={filter}
              inline
              debounceMs={debounceMs}
              onChange={(value) => updateFilter(table, filter.filterId, { value })}
            />
          </PopoverContent>
        </Popover>
      )}
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={`Remove ${label} filter`}
              onClick={() => removeFilter(table, filter.filterId)}
            />
          }
        >
          <IconX />
        </TooltipTrigger>
        <TooltipContent>Remove filter</TooltipContent>
      </Tooltip>
    </ButtonGroup>
  );
}
