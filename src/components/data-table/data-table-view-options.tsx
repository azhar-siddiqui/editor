import type { Column, Table } from "@tanstack/react-table";
import { IconAdjustments, IconPinFilled, IconSearch } from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";

import { DataTableSortableList } from "@/components/data-table/data-table-sortable";
import { ShortcutTooltip, ToolbarLabel } from "@/components/data-table/data-table-shortcut";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DENSITIES, type Density } from "@/lib/data-table/density-feature";
import { getColumnLabel } from "@/lib/data-table/values";

const DENSITY_LABEL: Record<Density, string> = {
  compact: "Compact",
  default: "Default",
  comfortable: "Comfortable",
};

interface DataTableViewOptionsProps<TData> {
  table: Table<TData>;
}

/** Columns in their displayed order (pinning aside). */
function orderedColumns<TData>(table: Table<TData>) {
  const columns = table.getAllLeafColumns();
  const order = table.getState().columnOrder;
  if (order.length === 0) return columns;
  const position = (column: Column<TData>) => {
    const index = order.indexOf(column.id);
    return index === -1 ? order.length : index;
  };
  return [...columns].sort((a, b) => position(a) - position(b));
}

/**
 * Show, hide and reorder columns (drag the grip, or Space then arrow keys), change row density,
 * or go back to the default layout.
 */
export function DataTableViewOptions<TData>({ table }: DataTableViewOptionsProps<TData>) {
  const [query, setQuery] = useState("");
  const density = table.getState().density;
  const densityLabelId = useId();
  const listId = useId();

  const all = orderedColumns(table);
  const columns = all.filter((column) => column.getCanHide());
  const search = query.trim().toLowerCase();
  const matching = search
    ? columns.filter((column) => getColumnLabel(column).toLowerCase().includes(search))
    : columns;

  const reorder = (next: Column<TData>[]) => {
    // Fixed columns (selection, actions) stay pinned at the edges whatever their order.
    const fixed = all.filter((column) => !column.getCanHide());
    table.setColumnOrder([...fixed, ...next].map((column) => column.id));
  };

  const resetLayout = () => {
    table.resetColumnVisibility();
    table.resetColumnOrder();
    table.resetColumnSizing();
    table.resetColumnPinning();
    table.setDensity(table.initialState.density);
  };

  const renderColumn = (column: Column<TData>, handle?: ReactNode) => {
    const id = `${listId}-${column.id}`;
    return (
      <>
        {handle}
        <Checkbox
          id={id}
          checked={column.getIsVisible()}
          onCheckedChange={(checked) => column.toggleVisibility(checked)}
        />
        <Label htmlFor={id} className="min-w-0 flex-1 truncate py-1 font-normal">
          {getColumnLabel(column)}
        </Label>
        {column.getIsPinned() && (
          <IconPinFilled className="size-3.5 shrink-0 text-muted-foreground" aria-label="Pinned" />
        )}
      </>
    );
  };

  return (
    <Popover onOpenChange={(open) => !open && setQuery("")}>
      <ShortcutTooltip label="Columns and density">
        <PopoverTrigger render={<Button variant="outline" size="sm" />}>
          <IconAdjustments data-icon="inline-start" />
          <ToolbarLabel>View</ToolbarLabel>
        </PopoverTrigger>
      </ShortcutTooltip>
      <PopoverContent aria-label="Columns and density" align="end" className="w-72 gap-0 p-0">
        <div className="border-b p-2">
          <InputGroup className="h-8">
            <InputGroupAddon>
              <IconSearch />
            </InputGroupAddon>
            <InputGroupInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search columns"
              aria-label="Search columns"
            />
          </InputGroup>
        </div>
        <ScrollArea className="max-h-72">
          <div className="flex flex-col gap-1 p-2">
            <p className="px-1 text-xs font-medium text-muted-foreground">
              {search ? "Matching columns" : "Columns · drag to reorder"}
            </p>
            {matching.length === 0 && (
              <p className="px-1 py-4 text-center text-sm text-muted-foreground">
                No columns found.
              </p>
            )}
            {search ? (
              <ul className="flex flex-col gap-1">
                {matching.map((column) => (
                  <li key={column.id} className="flex items-center gap-2 px-1">
                    {renderColumn(column)}
                  </li>
                ))}
              </ul>
            ) : (
              <DataTableSortableList
                items={columns}
                getId={(column) => column.id}
                onReorder={reorder}
                renderItem={renderColumn}
                className="gap-0"
              />
            )}
          </div>
        </ScrollArea>
        <div className="flex flex-col gap-2 border-t p-2">
          <p className="px-1 text-xs font-medium text-muted-foreground" id={densityLabelId}>
            Row density
          </p>
          <ToggleGroup
            aria-labelledby={densityLabelId}
            variant="outline"
            size="sm"
            value={[density]}
            onValueChange={(value: string[]) => {
              const next = DENSITIES.find((d) => d === value[0]);
              if (next) table.setDensity(next);
            }}
            className="w-full"
          >
            {DENSITIES.map((option) => (
              <ToggleGroupItem key={option} value={option} className="flex-1">
                {DENSITY_LABEL[option]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button variant="ghost" size="sm" onClick={resetLayout}>
            Reset to default layout
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
