import type { Column, Table } from "@tanstack/react-table";
import { IconCirclePlus } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { getColumnFilter, setColumnFilter } from "@/lib/data-table/filter-feature";
import { formatNumber } from "@/lib/format";
import type { Option } from "@/lib/data-table/types";
import { getColumnLabel } from "@/lib/data-table/values";

interface DataTableFacetedFilterProps<TData> {
  table: Table<TData>;
  column: Column<TData>;
  /** Defaults to `meta.options`. */
  options?: Option[];
  /** Defaults to true for `multiSelect`, false for `select` and `boolean`. */
  multiple?: boolean;
}

/** Pick one or more values, with live counts of matching rows next to each. */
export function DataTableFacetedFilter<TData>({
  table,
  column,
  options: optionsProp,
  multiple: multipleProp,
}: DataTableFacetedFilterProps<TData>) {
  const meta = column.columnDef.meta;
  const variant = meta?.variant ?? "multiSelect";
  const options = optionsProp ?? meta?.options ?? [];
  const multiple = multipleProp ?? variant === "multiSelect";
  const isBoolean = variant === "boolean";
  const title = getColumnLabel(column);

  const filter = getColumnFilter(table, column.id);
  const ownsFilter = filter?.operator === (isBoolean ? "eq" : "inArray");
  const selected = new Set(
    ownsFilter ? (Array.isArray(filter.value) ? filter.value : [filter.value]) : [],
  );
  const facets = column.getFacetedUniqueValues();

  const apply = (values: string[]) => {
    if (values.length === 0) {
      setColumnFilter(table, column.id, null);
    } else if (isBoolean) {
      setColumnFilter(table, column.id, { operator: "eq", variant, value: values[0] ?? "" });
    } else {
      setColumnFilter(table, column.id, { operator: "inArray", variant, value: values });
    }
  };

  const toggle = (value: string) => {
    if (!multiple) {
      apply(selected.has(value) ? [] : [value]);
      return;
    }
    const next = new Set(selected);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    apply([...next]);
  };

  const count = (value: string) => {
    if (isBoolean) return facets.get(value === "true") ?? facets.get(value);
    return facets.get(value);
  };

  const selectedOptions = options.filter((option) => selected.has(option.value));

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="border-dashed" />}>
        <IconCirclePlus data-icon="inline-start" />
        {title}
        {selectedOptions.length > 0 && (
          <>
            <Separator orientation="vertical" className="mx-0.5 data-vertical:h-4" />
            {selectedOptions.length > 2 ? (
              <Badge variant="secondary" className="rounded-sm px-1 font-normal">
                {selectedOptions.length} selected
              </Badge>
            ) : (
              selectedOptions.map((option) => (
                <Badge
                  key={option.value}
                  variant="secondary"
                  className="rounded-sm px-1 font-normal"
                >
                  {option.label}
                </Badge>
              ))
            )}
          </>
        )}
      </PopoverTrigger>
      <PopoverContent aria-label={`Filter ${title}`} className="w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder={title} aria-label={`Search ${title.toLowerCase()}`} />
          <CommandList>
            <CommandEmpty>No options found.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const optionCount = count(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    data-checked={selected.has(option.value)}
                    onSelect={() => toggle(option.value)}
                  >
                    {option.icon && <option.icon className="text-muted-foreground" />}
                    <span className="flex-1 truncate">{option.label}</span>
                    {optionCount !== undefined && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatNumber(optionCount)}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {selected.size > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={() => apply([])} className="justify-center">
                    Clear filter
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
