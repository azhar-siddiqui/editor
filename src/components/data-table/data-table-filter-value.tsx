import type { Column } from "@tanstack/react-table";
import { IconCalendar } from "@tabler/icons-react";
import { cn } from "cn";
import { format } from "date-fns";
import { useState, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { dayPresets, dayToMs, rangePresets, toPickerRange } from "@/lib/data-table/date-values";
import { isValuelessOperator, RELATIVE_DATE_PRESETS } from "@/lib/data-table/filter-operators";
import type { ColumnFilterRule, Option } from "@/lib/data-table/types";
import { formatNumber } from "@/lib/format";
import { getColumnLabel } from "@/lib/data-table/values";

interface DataTableFilterValueProps<TData> {
  column: Column<TData>;
  filter: ColumnFilterRule;
  onChange: (value: string | string[]) => void;
  /** Delay before typed text and numbers apply. */
  debounceMs?: number;
  className?: string;
  /**
   * Render option lists and calendars in place instead of behind their own popover,
   * for hosts that are already a popover (the command menu's chips).
   */
  inline?: boolean;
}

const asList = (value: string | string[]) => (Array.isArray(value) ? value : [value]);

/** The value editor for one filter rule, chosen from the column's variant and the operator. */
export function DataTableFilterValue<TData>({
  column,
  filter,
  onChange,
  debounceMs = 300,
  className,
  inline = false,
}: DataTableFilterValueProps<TData>) {
  const meta = column.columnDef.meta;
  const label = getColumnLabel(column).toLowerCase();
  const values = asList(filter.value);

  if (isValuelessOperator(filter.operator)) {
    return (
      <div
        className={cn(
          "flex h-7 items-center rounded-md border border-dashed border-input px-2 text-sm text-muted-foreground",
          className,
        )}
      >
        No value needed
      </div>
    );
  }

  switch (filter.variant) {
    case "text":
      return (
        <DebouncedInput
          aria-label={`Filter ${label}`}
          placeholder={meta?.placeholder ?? "Enter a value…"}
          value={values[0] ?? ""}
          onCommit={onChange}
          debounceMs={debounceMs}
          className={className}
        />
      );

    case "number":
    case "range":
      if (filter.operator === "isBetween") {
        return (
          <div className={cn("flex items-center gap-1.5", className)}>
            <DebouncedInput
              aria-label={`Minimum ${label}`}
              placeholder="Min"
              type="number"
              unit={meta?.unit}
              value={values[0] ?? ""}
              onCommit={(from) => onChange([from, values[1] ?? ""])}
              debounceMs={debounceMs}
            />
            <span className="text-sm text-muted-foreground">and</span>
            <DebouncedInput
              aria-label={`Maximum ${label}`}
              placeholder="Max"
              type="number"
              unit={meta?.unit}
              value={values[1] ?? ""}
              onCommit={(to) => onChange([values[0] ?? "", to])}
              debounceMs={debounceMs}
            />
          </div>
        );
      }
      return (
        <DebouncedInput
          aria-label={`Filter ${label}`}
          placeholder="Enter a number…"
          type="number"
          unit={meta?.unit}
          value={values[0] ?? ""}
          onCommit={onChange}
          debounceMs={debounceMs}
          className={className}
        />
      );

    case "date":
    case "dateRange":
      if (filter.operator === "isRelativeToToday") {
        return (
          <RelativeDatePicker
            label={label}
            value={values}
            onChange={onChange}
            className={className}
          />
        );
      }
      if (inline) {
        return (
          <DateCalendar
            range={filter.operator === "isBetween"}
            value={values}
            onChange={onChange}
          />
        );
      }
      return (
        <DatePicker
          label={label}
          range={filter.operator === "isBetween"}
          value={values}
          onChange={onChange}
          className={className}
        />
      );

    case "select":
    case "multiSelect":
      if (inline) {
        return (
          <OptionsCommand
            label={label}
            options={meta?.options ?? []}
            counts={column.getFacetedUniqueValues()}
            value={values.filter(Boolean)}
            onChange={onChange}
          />
        );
      }
      return (
        <OptionsPicker
          label={label}
          options={meta?.options ?? []}
          value={values.filter(Boolean)}
          onChange={onChange}
          className={className}
        />
      );

    case "boolean": {
      const options = meta?.options ?? [
        { label: "True", value: "true" },
        { label: "False", value: "false" },
      ];
      return (
        <Select
          items={options}
          value={values[0] || null}
          onValueChange={(value) => value !== null && onChange(value)}
        >
          <SelectTrigger
            size="sm"
            aria-label={`Filter ${label}`}
            className={cn("w-full", className)}
          >
            <SelectValue placeholder="Pick a value" />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }
  }
}

// ---------------------------------------------------------------------------

interface DebouncedInputProps extends Omit<
  ComponentProps<typeof InputGroupInput>,
  "value" | "onChange"
> {
  value: string;
  onCommit: (value: string) => void;
  debounceMs: number;
  unit?: string;
}

/** Text or number input that applies after typing stops and follows outside changes. */
function DebouncedInput({
  value,
  onCommit,
  debounceMs,
  unit,
  className,
  ...props
}: DebouncedInputProps) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }
  const commit = useDebouncedCallback(onCommit, debounceMs);

  return (
    <InputGroup className={cn("h-7 min-w-0", className)}>
      <InputGroupInput
        {...props}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          commit(event.target.value);
        }}
        className={cn(props.type === "number" && "tabular-nums")}
      />
      {unit && (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{unit}</InputGroupText>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

function OptionsPicker({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  className?: string;
}) {
  const selected = new Set(value);
  const picked = options.filter((option) => selected.has(option.value));

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn("min-w-0 justify-start font-normal", className)}
            aria-label={`Filter ${label}`}
          />
        }
      >
        <span className={cn("truncate", picked.length === 0 && "text-muted-foreground")}>
          {picked.length === 0
            ? "Pick values…"
            : picked.length > 2
              ? `${picked.length} selected`
              : picked.map((option) => option.label).join(", ")}
        </span>
      </PopoverTrigger>
      <PopoverContent aria-label={`Filter ${label}`} className="w-52 p-0" align="start">
        <OptionsCommand label={label} options={options} value={value} onChange={onChange} />
      </PopoverContent>
    </Popover>
  );
}

/** Searchable list of options with checks (and counts, when given). */
function OptionsCommand({
  label,
  options,
  counts,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  counts?: Map<unknown, number>;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const selected = new Set(value);
  const toggle = (optionValue: string) =>
    onChange(
      selected.has(optionValue) ? value.filter((v) => v !== optionValue) : [...value, optionValue],
    );

  return (
    <Command>
      <CommandInput placeholder="Search…" aria-label={`Search ${label}`} />
      <CommandList>
        <CommandEmpty>No options found.</CommandEmpty>
        <CommandGroup>
          {options.map((option) => {
            const count = counts?.get(option.value);
            return (
              <CommandItem
                key={option.value}
                value={option.label}
                data-checked={selected.has(option.value)}
                onSelect={() => toggle(option.value)}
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
      </CommandList>
    </Command>
  );
}

function parseDate(value: string | undefined) {
  if (!value) return undefined;
  const ms = Number(value);
  return Number.isFinite(ms) ? new Date(ms) : undefined;
}

function DatePicker({
  label,
  range,
  value,
  onChange,
  className,
}: {
  label: string;
  range: boolean;
  value: string[];
  onChange: (value: string | string[]) => void;
  className?: string;
}) {
  const from = parseDate(value[0]);
  const to = range ? parseDate(value[1]) : undefined;

  let text = range ? "Pick dates…" : "Pick a date…";
  if (range && (from || to)) {
    text = `${from ? format(from, "PP") : "…"} – ${to ? format(to, "PP") : "…"}`;
  } else if (!range && from) {
    text = format(from, "PP");
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn("min-w-0 justify-start font-normal", className)}
            aria-label={`Filter ${label}`}
          />
        }
      >
        <IconCalendar data-icon="inline-start" />
        <span className={cn("truncate tabular-nums", !from && !to && "text-muted-foreground")}>
          {text}
        </span>
      </PopoverTrigger>
      <PopoverContent aria-label={`Filter ${label}`} className="w-auto p-0" align="start">
        <DateCalendar range={range} value={value} onChange={onChange} />
      </PopoverContent>
    </Popover>
  );
}

function DateCalendar({
  range,
  value,
  onChange,
}: {
  range: boolean;
  value: string[];
  onChange: (value: string | string[]) => void;
}) {
  return (
    <DateRangePicker
      mode={range ? "range" : "single"}
      value={toPickerRange(value[0], range ? value[1] : undefined)}
      onValueChange={(next) =>
        range ? onChange([dayToMs(next?.from), dayToMs(next?.to)]) : onChange(dayToMs(next?.from))
      }
      presets={range ? rangePresets() : dayPresets()}
      showSummary={false}
      className="rounded-none border-0 bg-transparent"
    />
  );
}

function RelativeDatePicker({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  className?: string;
}) {
  const items = RELATIVE_DATE_PRESETS.map((preset) => ({
    label: preset.label,
    value: preset.value.join(","),
  }));
  const current = value.length === 2 ? value.join(",") : null;
  const known = items.some((item) => item.value === current);

  return (
    <Select
      items={items}
      value={known ? current : null}
      onValueChange={(next) => next !== null && onChange(next.split(","))}
    >
      <SelectTrigger size="sm" aria-label={`Filter ${label}`} className={cn("w-full", className)}>
        <SelectValue placeholder={current ? "Custom range" : "Pick a range…"} />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Short text for a filter's value, e.g. `Done, Todo` or `Dec 1 – Dec 9, 2026`. Empty when unset. */
export function describeFilterValue<TData>(column: Column<TData>, filter: ColumnFilterRule) {
  if (isValuelessOperator(filter.operator)) return "";
  const meta = column.columnDef.meta;
  const values = asList(filter.value).filter(Boolean);
  if (values.length === 0) return "";
  switch (filter.variant) {
    case "select":
    case "multiSelect":
    case "boolean": {
      const labels = values.map(
        (value) => meta?.options?.find((option) => option.value === value)?.label ?? value,
      );
      return labels.length > 2 ? `${labels.length} values` : labels.join(", ");
    }
    case "date":
    case "dateRange": {
      if (filter.operator === "isRelativeToToday") {
        const key = asList(filter.value).join(",");
        return (
          RELATIVE_DATE_PRESETS.find((preset) => preset.value.join(",") === key)?.label ??
          "Custom range"
        );
      }
      const [from, to] = asList(filter.value).map(parseDate);
      if (filter.operator !== "isBetween") return from ? format(from, "PP") : "";
      return `${from ? format(from, "MMM d") : "…"} – ${to ? format(to, "MMM d, yyyy") : "…"}`;
    }
    case "number":
    case "range": {
      const unit = meta?.unit ? ` ${meta.unit}` : "";
      const [rawFrom, rawTo] = asList(filter.value);
      const show = (v: string | undefined) => (v ? formatNumber(Number(v)) : "…");
      const [from, to] = [show(rawFrom), show(rawTo)];
      return filter.operator === "isBetween" ? `${from} – ${to}${unit}` : `${from}${unit}`;
    }
    case "text":
      return `“${values[0]}”`;
  }
}
