import type { Column, Table } from "@tanstack/react-table";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { getColumnFilter, setColumnFilter } from "@/lib/data-table/filter-feature";
import { formatNumber } from "@/lib/format";
import { getColumnLabel } from "@/lib/data-table/values";

interface DataTableSliderFilterProps<TData> {
  table: Table<TData>;
  column: Column<TData>;
  /** Delay before a drag is applied, so big tables don't refilter on every pixel. */
  debounceMs?: number;
}

type Range = [number, number];

function clamp(value: number, [min, max]: Range) {
  return Math.min(Math.max(value, min), max);
}

/** Numeric range (`isBetween`) with a slider and two inputs. Bounds come from `meta.range` or the data. */
export function DataTableSliderFilter<TData>({
  table,
  column,
  debounceMs = 150,
}: DataTableSliderFilterProps<TData>) {
  const id = useId();
  const meta = column.columnDef.meta;
  const title = getColumnLabel(column);
  const unit = meta?.unit;

  const facetedBounds = column.getFacetedMinMaxValues();
  const bounds: Range = meta?.range ?? [facetedBounds?.[0] ?? 0, facetedBounds?.[1] ?? 100];
  const step = meta?.step ?? (bounds[1] - bounds[0] <= 30 ? 0.5 : 1);

  const filter = getColumnFilter(table, column.id);
  const values =
    filter?.operator === "isBetween" && Array.isArray(filter.value) ? filter.value : [];
  const parse = (value: string | undefined, fallback: number) => {
    const number = value === undefined || value === "" ? Number.NaN : Number(value);
    return Number.isFinite(number) ? clamp(number, bounds) : fallback;
  };
  const applied: Range = [parse(values[0], bounds[0]), parse(values[1], bounds[1])];
  const isActive = applied[0] !== bounds[0] || applied[1] !== bounds[1];

  // Local while dragging; follows the applied filter when it changes elsewhere (e.g. Reset).
  const [draft, setDraft] = useState<Range>(applied);
  const [lastApplied, setLastApplied] = useState(applied.join());
  if (applied.join() !== lastApplied) {
    setLastApplied(applied.join());
    setDraft(applied);
  }

  const commit = useDebouncedCallback((next: Range) => {
    const [from, to] = next[0] <= next[1] ? next : [next[1], next[0]];
    if (from === bounds[0] && to === bounds[1]) {
      setColumnFilter(table, column.id, null);
    } else {
      setColumnFilter(table, column.id, {
        operator: "isBetween",
        variant: meta?.variant ?? "range",
        value: [String(from), String(to)],
      });
    }
  }, debounceMs);

  const update = (next: Range) => {
    setDraft(next);
    commit(next);
  };

  const onInput = (index: 0 | 1, text: string) => {
    const number = Number(text);
    if (text === "" || !Number.isFinite(number)) return;
    const next: Range = [...draft];
    next[index] = clamp(number, bounds);
    update(next);
  };

  const format = (value: number) => `${formatNumber(value)}${unit ? ` ${unit}` : ""}`;

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="border-dashed" />}>
        <IconAdjustmentsHorizontal data-icon="inline-start" />
        {title}
        {isActive && (
          <>
            <Separator orientation="vertical" className="mx-0.5 data-vertical:h-4" />
            <span className="font-normal tabular-nums">
              {format(applied[0])} – {format(applied[1])}
            </span>
          </>
        )}
      </PopoverTrigger>
      <PopoverContent aria-label={`Filter ${title}`} className="w-72" align="start">
        <div className="flex flex-col gap-4">
          <p className="text-sm font-medium">{title}</p>
          <div className="grid grid-cols-2 gap-2">
            {([0, 1] as const).map((index) => (
              <div key={index} className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-${index}`} className="text-xs text-muted-foreground">
                  {index === 0 ? "Min" : "Max"}
                </Label>
                <InputGroup>
                  <InputGroupInput
                    id={`${id}-${index}`}
                    type="number"
                    inputMode="decimal"
                    min={bounds[0]}
                    max={bounds[1]}
                    step={step}
                    value={draft[index]}
                    onChange={(event) => onInput(index, event.target.value)}
                    className="tabular-nums"
                  />
                  {unit && (
                    <InputGroupAddon align="inline-end">
                      <InputGroupText>{unit}</InputGroupText>
                    </InputGroupAddon>
                  )}
                </InputGroup>
              </div>
            ))}
          </div>
          <Slider
            aria-label={`${title} range`}
            min={bounds[0]}
            max={bounds[1]}
            step={step}
            value={draft}
            onValueChange={(value) => {
              if (Array.isArray(value) && value.length === 2) {
                update([value[0] ?? bounds[0], value[1] ?? bounds[1]]);
              }
            }}
          />
          <Button variant="outline" size="sm" disabled={!isActive} onClick={() => update(bounds)}>
            Clear filter
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
