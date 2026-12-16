import type { ColumnSort, Table } from "@tanstack/react-table";
import { IconArrowsSort, IconTrash } from "@tabler/icons-react";

import { DataTableSortableList } from "@/components/data-table/data-table-sortable";
import { ShortcutTooltip, ToolbarLabel } from "@/components/data-table/data-table-shortcut";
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
import { getColumnLabel } from "@/lib/data-table/values";

const DIRECTIONS = [
  { value: "asc", label: "Ascending" },
  { value: "desc", label: "Descending" },
];

interface DataTableSortListProps<TData> {
  table: Table<TData>;
}

/** Multi-column sort builder: add rules, change column and direction, drag to set priority. */
export function DataTableSortList<TData>({ table }: DataTableSortListProps<TData>) {
  const sorting = table.getState().sorting;
  const sortable = table.getAllLeafColumns().filter((column) => column.getCanSort());
  const labels = sortable.map((column) => ({ value: column.id, label: getColumnLabel(column) }));
  const unused = sortable.filter((column) => !sorting.some((sort) => sort.id === column.id));

  const update = (id: string, next: Partial<ColumnSort>) =>
    table.setSorting((current) =>
      current.map((sort) => (sort.id === id ? { ...sort, ...next } : sort)),
    );

  const add = () => {
    const column = unused[0];
    if (column) table.setSorting((current) => [...current, { id: column.id, desc: false }]);
  };

  return (
    <Popover>
      <ShortcutTooltip label="Sort" shortcut={TABLE_SHORTCUTS.sort}>
        <PopoverTrigger render={<Button variant="outline" size="sm" />} {...shortcutTarget("sort")}>
          <IconArrowsSort data-icon="inline-start" />
          <ToolbarLabel>Sort</ToolbarLabel>
          {sorting.length > 0 && (
            <Badge variant="secondary" className="h-4.5 rounded-sm px-1 font-mono text-xs">
              {sorting.length}
            </Badge>
          )}
        </PopoverTrigger>
      </ShortcutTooltip>
      <PopoverContent align="end" className="w-[min(26rem,90vw)]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-medium">
              {sorting.length > 0 ? "Sort by" : "No sorting applied"}
            </p>
            {sorting.length === 0 && (
              <p className="text-sm text-muted-foreground">Add a sort to order the rows.</p>
            )}
          </div>
          {sorting.length > 0 && (
            <DataTableSortableList
              items={sorting}
              getId={(sort) => sort.id}
              onReorder={(next) => table.setSorting(next)}
              renderItem={(sort, handle) => {
                const choices = labels.filter(
                  (choice) =>
                    choice.value === sort.id || !sorting.some((s) => s.id === choice.value),
                );
                return (
                  <>
                    {handle}
                    <Select
                      items={choices}
                      value={sort.id}
                      onValueChange={(id) =>
                        id !== null &&
                        table.setSorting((current) =>
                          current.map((s) => (s.id === sort.id ? { ...s, id } : s)),
                        )
                      }
                    >
                      <SelectTrigger size="sm" className="min-w-0 flex-1" aria-label="Sort column">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {choices.map((choice) => (
                          <SelectItem key={choice.value} value={choice.value}>
                            {choice.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      items={DIRECTIONS}
                      value={sort.desc ? "desc" : "asc"}
                      onValueChange={(direction) => update(sort.id, { desc: direction === "desc" })}
                    >
                      <SelectTrigger size="sm" className="w-32" aria-label="Sort direction">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DIRECTIONS.map((direction) => (
                          <SelectItem key={direction.value} value={direction.value}>
                            {direction.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Remove sort"
                            className="shrink-0 text-muted-foreground"
                            onClick={() =>
                              table.setSorting((current) => current.filter((s) => s.id !== sort.id))
                            }
                          />
                        }
                      >
                        <IconTrash />
                      </TooltipTrigger>
                      <TooltipContent>Remove sort</TooltipContent>
                    </Tooltip>
                  </>
                );
              }}
            />
          )}
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={add} disabled={unused.length === 0}>
              Add sort
            </Button>
            {sorting.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => table.setSorting([])}>
                Reset sorting
              </Button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
