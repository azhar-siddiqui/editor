import type { ColumnDef, ColumnMeta, Row, SortingFn } from "@tanstack/react-table";
import { IconCheck, IconX } from "@tabler/icons-react";
import { format, formatDistanceToNow, isValid } from "date-fns";
import type { ReactNode } from "react";

import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import {
  createRowActionsHandle,
  DataTableRowActions,
  DataTableRowActionsMenu,
  type DataTableRowMenuOptions,
} from "@/components/data-table/data-table-row-actions";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  createTooltipHandle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatCurrency, formatNumber } from "@/lib/format";
import { toggleRowSelection } from "@/lib/data-table/selection";
import { toDate, toText } from "@/lib/data-table/values";
import type { Option, OptionTone } from "@/lib/data-table/types";

/** A key of the row type, so column ids are type-checked. */
export type ColumnKey<TData> = Extract<keyof TData, string>;

export interface ColumnOptions<TData> {
  /** Header text; also used by filters, view options and export. */
  label: string;
  /** Fixed width in px. Leave out to share the remaining width with other unsized columns. */
  size?: number;
  enableSorting?: boolean;
  enableHiding?: boolean;
  /** Replaces the default cell content. */
  cell?: (row: TData) => ReactNode;
  footer?: ColumnDef<TData>["footer"];
  /**
   * Included in the toolbar search. Defaults to true for text and badge columns, false for
   * numbers, money, dates and booleans. Server-mode backends must search the same columns.
   */
  searchable?: boolean;
  /** Merged over the helper's meta. */
  meta?: ColumnMeta<TData, unknown>;
}

/**
 * Tone colors the tint and the icon; the label stays `text-foreground`. Status-colored text
 * at badge size falls below 4.5:1 on the tint in the light theme (warning was 2.8:1).
 */
const TONE_CLASS: Record<OptionTone, string> = {
  neutral: "text-muted-foreground",
  success: "border-transparent bg-success/10 text-foreground [&>svg]:text-success",
  warning: "border-transparent bg-warning/10 text-foreground [&>svg]:text-warning",
  info: "border-transparent bg-info/10 text-foreground [&>svg]:text-info",
  destructive: "border-transparent bg-destructive/10 text-foreground [&>svg]:text-destructive",
};

const EMPTY_CELL = <span className="text-muted-foreground">—</span>;

function isBlank(value: unknown) {
  return value === null || value === undefined || value === "";
}

function column<TData>(
  key: ColumnKey<TData>,
  options: ColumnOptions<TData>,
  defaults: {
    meta: ColumnMeta<TData, unknown>;
    size?: number;
    searchable?: boolean;
    render: (value: unknown) => ReactNode;
    /** Extra content in the header cell, after the title (e.g. a shared tooltip root). */
    headerExtra?: ReactNode;
  },
): ColumnDef<TData> {
  const meta: ColumnMeta<TData, unknown> = {
    label: options.label,
    ...defaults.meta,
    ...options.meta,
  };
  const { cell } = options;
  return {
    accessorKey: key,
    meta,
    size: options.size ?? defaults.size,
    enableSorting: options.enableSorting ?? true,
    enableHiding: options.enableHiding ?? true,
    enableGlobalFilter: options.searchable ?? defaults.searchable ?? true,
    footer: options.footer,
    header: ({ column: col, table }) => (
      <>
        <DataTableColumnHeader column={col} table={table} label={options.label} />
        {defaults.headerExtra}
      </>
    ),
    cell: ({ row, getValue }) => (cell ? cell(row.original) : defaults.render(getValue())),
  };
}

// ---------------------------------------------------------------------------
// Value columns
// ---------------------------------------------------------------------------

export function textColumn<TData>(key: ColumnKey<TData>, options: ColumnOptions<TData>) {
  return column(key, options, {
    meta: { variant: "text", placeholder: `Search ${options.label.toLowerCase()}…` },
    render: (value) => (isBlank(value) ? EMPTY_CELL : toText(value)),
  });
}

export interface NumberColumnOptions<TData> extends ColumnOptions<TData> {
  /** Shown after the number, e.g. "hrs". */
  unit?: string;
  /** Bounds for the range filter. When set, the column filters with a slider. */
  range?: [number, number];
}

export function numberColumn<TData>(key: ColumnKey<TData>, options: NumberColumnOptions<TData>) {
  const { unit, range } = options;
  return column(key, options, {
    size: 120,
    searchable: false,
    meta: { variant: range ? "range" : "number", unit, range, align: "right" },
    render: (value) =>
      typeof value === "number" ? (
        <span className="tabular-nums">
          {formatNumber(value)}
          {unit && <span className="ml-1 text-muted-foreground">{unit}</span>}
        </span>
      ) : (
        EMPTY_CELL
      ),
  });
}

/** Money in the store currency (`src/lib/format.ts`). Exports the raw number. */
export function currencyColumn<TData>(key: ColumnKey<TData>, options: ColumnOptions<TData>) {
  return column(key, options, {
    size: 130,
    searchable: false,
    meta: { variant: "number", align: "right" },
    render: (value) =>
      typeof value === "number" ? (
        <span className="tabular-nums">{formatCurrency(value)}</span>
      ) : (
        EMPTY_CELL
      ),
  });
}

const dateSortingFn = <TData,>(a: Row<TData>, b: Row<TData>, id: string) =>
  (toDate(a.getValue(id))?.getTime() ?? 0) - (toDate(b.getValue(id))?.getTime() ?? 0);

export interface DateColumnOptions<TData> extends ColumnOptions<TData> {
  /** date-fns format string. Defaults to "PP" (e.g. "Dec 16, 2026"). */
  dateFormat?: string;
}

/** Accepts Date, ISO string or epoch ms. Hover shows the relative time. */
export function dateColumn<TData>(key: ColumnKey<TData>, options: DateColumnOptions<TData>) {
  const dateFormat = options.dateFormat ?? "PP";
  // One tooltip for the whole column (mounted with the header); each cell passes its date.
  const tooltip = createTooltipHandle<Date>();
  return {
    ...column(key, options, {
      headerExtra: (
        <Tooltip handle={tooltip}>
          {({ payload }) =>
            payload && (
              <TooltipContent>{formatDistanceToNow(payload, { addSuffix: true })}</TooltipContent>
            )
          }
        </Tooltip>
      ),
      size: 140,
      searchable: false,
      meta: {
        variant: "dateRange",
        exportValue: (_row, value) => toDate(value)?.toISOString() ?? null,
      },
      render: (value) => {
        const date = toDate(value);
        if (!date || !isValid(date)) return EMPTY_CELL;
        return (
          <TooltipTrigger
            handle={tooltip}
            payload={date}
            render={<span className="tabular-nums" />}
          >
            {format(date, dateFormat)}
          </TooltipTrigger>
        );
      },
    }),
    sortingFn: dateSortingFn as SortingFn<TData>,
  } satisfies ColumnDef<TData>;
}

export interface BadgeColumnOptions<TData> extends ColumnOptions<TData> {
  /** Every possible value, with label, icon and tone. Drives the cell, filter and export. */
  options: Option[];
}

/** Maps a value to a labelled badge (icon + tone), e.g. status or priority. */
export function badgeColumn<TData>(key: ColumnKey<TData>, options: BadgeColumnOptions<TData>) {
  const byValue = new Map(options.options.map((option) => [option.value, option]));
  return column(key, options, {
    size: 140,
    meta: {
      variant: "multiSelect",
      options: options.options,
      exportValue: (_row, value) => byValue.get(toText(value))?.label ?? toText(value),
    },
    render: (value) => {
      if (isBlank(value)) return EMPTY_CELL;
      const option = byValue.get(toText(value));
      if (!option) return toText(value);
      return (
        <Badge variant="outline" className={TONE_CLASS[option.tone ?? "neutral"]}>
          {option.icon && <option.icon data-icon="inline-start" />}
          {option.label}
        </Badge>
      );
    },
  });
}

export interface BooleanColumnOptions<TData> extends ColumnOptions<TData> {
  trueLabel?: string;
  falseLabel?: string;
}

export function booleanColumn<TData>(key: ColumnKey<TData>, options: BooleanColumnOptions<TData>) {
  const { trueLabel = "Yes", falseLabel = "No" } = options;
  return column(key, options, {
    size: 100,
    searchable: false,
    meta: {
      variant: "boolean",
      options: [
        { label: trueLabel, value: "true" },
        { label: falseLabel, value: "false" },
      ],
      exportValue: (_row, value) => (value ? trueLabel : falseLabel),
    },
    render: (value) =>
      value ? (
        <span className="inline-flex items-center gap-1.5">
          <IconCheck className="size-4 text-success" aria-hidden />
          {trueLabel}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <IconX className="size-4" aria-hidden />
          {falseLabel}
        </span>
      ),
  });
}

// ---------------------------------------------------------------------------
// Structural columns
// ---------------------------------------------------------------------------

/** Checkbox column (Shift-click selects a range). Pinned left by `useDataTable`; never sorted, hidden, resized or exported. */
export function selectColumn<TData>(): ColumnDef<TData> {
  return {
    id: "select",
    size: 40,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    meta: { label: "Select", exportable: false },
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
      />
    ),
    cell: ({ row, table }) => (
      <Checkbox
        aria-label="Select row"
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        // Shift-click selects a range; keep the browser from also selecting text.
        onMouseDown={(event) => event.shiftKey && event.preventDefault()}
        onCheckedChange={(checked, details) => {
          const extend = details.event instanceof MouseEvent && details.event.shiftKey;
          toggleRowSelection(table, row, checked, extend);
        }}
      />
    ),
  };
}

export type ActionsColumnOptions<TData> = DataTableRowMenuOptions<TData>;

/** The "…" row menu. Pinned right by `useDataTable`; never sorted, hidden, resized or exported. */
export function actionsColumn<TData>({
  onAction,
  actions,
  items,
  showShortcuts,
}: ActionsColumnOptions<TData>): ColumnDef<TData> {
  // One menu for the whole column; each row's button opens it with its row.
  const handle = createRowActionsHandle<TData>();
  return {
    id: "actions",
    size: 48,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    meta: { label: "Actions", exportable: false, align: "right" },
    header: () => (
      <>
        <span className="sr-only">Actions</span>
        <DataTableRowActionsMenu
          handle={handle}
          onAction={onAction}
          actions={actions}
          items={items}
          showShortcuts={showShortcuts}
        />
      </>
    ),
    cell: ({ row }) => (
      <DataTableRowActions
        row={row}
        handle={handle}
        onAction={onAction}
        actions={actions}
        items={items}
        showShortcuts={showShortcuts}
      />
    ),
  };
}
