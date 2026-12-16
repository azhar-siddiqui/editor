import type { Row } from "@tanstack/react-table";
import { IconCopy, IconDots, IconEye, IconPencil, IconTrash, type Icon } from "@tabler/icons-react";
import { Fragment } from "react";

import { Button } from "@/components/ui/button";
import { platform } from "@/components/title-bar/use-app-window";
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import {
  createDropdownMenuHandle,
  DropdownMenu,
  DropdownMenuContent,
  type DropdownMenuHandle,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DataTableRowAction, DataTableRowActionVariant } from "@/lib/data-table/types";

/** An extra menu item next to the built-in actions. */
export interface DataTableRowMenuItem<TData> {
  label: string;
  icon?: Icon;
  destructive?: boolean;
  shortcut?: string;
  onSelect: (row: Row<TData>) => void;
}

// Shown with `showShortcuts`: Enter opens the focused row, Delete / Backspace removes rows.
const KEY_HINT: Partial<Record<DataTableRowActionVariant, string>> = {
  view: "↵",
  delete: platform === "macos" ? "⌫" : "Del",
};

const BUILT_IN: Record<DataTableRowActionVariant, { label: string; icon: Icon }> = {
  view: { label: "View", icon: IconEye },
  update: { label: "Edit", icon: IconPencil },
  duplicate: { label: "Duplicate", icon: IconCopy },
  delete: { label: "Delete", icon: IconTrash },
};

export const DEFAULT_ROW_ACTIONS: DataTableRowActionVariant[] = [
  "view",
  "update",
  "duplicate",
  "delete",
];

export interface DataTableRowMenuOptions<TData> {
  /** Receives the chosen action; the screen does the work (open, confirm, mutate). */
  onAction: (action: DataTableRowAction<TData>) => void;
  /** Built-in actions to offer. Defaults to view, edit, duplicate and delete. */
  actions?: DataTableRowActionVariant[];
  items?: DataTableRowMenuItem<TData>[];
  /**
   * Show the ↵ and ⌫ key hints. Set it when `DataTable`'s `onRowOpen` does what "View" does
   * and `onDeleteRows` what "Delete" does.
   */
  showShortcuts?: boolean;
}

interface MenuEntry {
  key: string;
  label: string;
  icon?: Icon;
  shortcut?: string;
  destructive: boolean;
  separatorBefore: boolean;
  onSelect: () => void;
}

/** One ordered list for the "…" menu and the right-click menu. "Delete" goes last. */
function getMenuEntries<TData>(
  row: Row<TData>,
  {
    onAction,
    actions = DEFAULT_ROW_ACTIONS,
    items = [],
    showShortcuts = false,
  }: DataTableRowMenuOptions<TData>,
): MenuEntry[] {
  const regular = actions.filter((variant) => variant !== "delete");
  const entries: MenuEntry[] = [
    ...regular.map((variant) => ({
      key: variant,
      ...BUILT_IN[variant],
      shortcut: showShortcuts ? KEY_HINT[variant] : undefined,
      destructive: false,
      separatorBefore: false,
      onSelect: () => onAction({ row, variant }),
    })),
    ...items.map((item) => ({
      key: `item-${item.label}`,
      label: item.label,
      icon: item.icon,
      shortcut: item.shortcut,
      destructive: item.destructive ?? false,
      separatorBefore: false,
      onSelect: () => item.onSelect(row),
    })),
  ];
  if (actions.includes("delete")) {
    entries.push({
      key: "delete",
      ...BUILT_IN.delete,
      shortcut: showShortcuts ? KEY_HINT.delete : undefined,
      destructive: true,
      separatorBefore: entries.length > 0,
      onSelect: () => onAction({ row, variant: "delete" }),
    });
  }
  return entries;
}

interface DataTableRowActionsProps<TData> extends DataTableRowMenuOptions<TData> {
  row: Row<TData>;
}

/** Connects every row's "…" button to one shared menu; see `DataTableRowActionsMenu`. */
export type RowActionsHandle<TData> = DropdownMenuHandle<Row<TData>>;

export function createRowActionsHandle<TData>(): RowActionsHandle<TData> {
  return createDropdownMenuHandle<Row<TData>>();
}

function RowMenuContent<TData>({ row, ...options }: DataTableRowActionsProps<TData>) {
  return (
    <DropdownMenuContent align="end" className="w-44">
      {getMenuEntries(row, options).map((entry) => (
        <Fragment key={entry.key}>
          {entry.separatorBefore && <DropdownMenuSeparator />}
          <DropdownMenuItem
            variant={entry.destructive ? "destructive" : "default"}
            onClick={entry.onSelect}
          >
            {entry.icon && <entry.icon />}
            {entry.label}
            {entry.shortcut && <DropdownMenuShortcut>{entry.shortcut}</DropdownMenuShortcut>}
          </DropdownMenuItem>
        </Fragment>
      ))}
    </DropdownMenuContent>
  );
}

const TRIGGER_BUTTON = (
  <Button
    variant="ghost"
    size="icon-sm"
    aria-label="Row actions"
    className="text-muted-foreground aria-expanded:text-foreground"
  />
);

/**
 * The menu behind every row's "…" button when they share a `handle`. Render it once per
 * table (`actionsColumn` puts it in the column header): a menu per row is the most expensive
 * part of mounting a row, which matters when a virtualized list mounts rows as you scroll.
 */
export function DataTableRowActionsMenu<TData>({
  handle,
  ...options
}: DataTableRowMenuOptions<TData> & { handle: RowActionsHandle<TData> }) {
  return (
    <DropdownMenu handle={handle}>
      {({ payload }) => payload && <RowMenuContent row={payload} {...options} />}
    </DropdownMenu>
  );
}

/**
 * The "…" button at the end of a row. With `handle` it opens the shared
 * `DataTableRowActionsMenu`; without one it brings its own menu.
 */
export function DataTableRowActions<TData>({
  row,
  handle,
  ...options
}: DataTableRowActionsProps<TData> & { handle?: RowActionsHandle<TData> }) {
  if (handle) {
    return (
      <DropdownMenuTrigger handle={handle} payload={row} render={TRIGGER_BUTTON}>
        <IconDots />
      </DropdownMenuTrigger>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={TRIGGER_BUTTON}>
        <IconDots />
      </DropdownMenuTrigger>
      <RowMenuContent row={row} {...options} />
    </DropdownMenu>
  );
}

/** The same actions as context menu items, for `DataTable`'s `renderContextMenu` prop. */
export function DataTableRowContextMenuItems<TData>({
  row,
  ...options
}: DataTableRowActionsProps<TData>) {
  return getMenuEntries(row, options).map((entry) => (
    <Fragment key={entry.key}>
      {entry.separatorBefore && <ContextMenuSeparator />}
      <ContextMenuItem
        variant={entry.destructive ? "destructive" : "default"}
        onClick={entry.onSelect}
      >
        {entry.icon && <entry.icon />}
        {entry.label}
        {entry.shortcut && <ContextMenuShortcut>{entry.shortcut}</ContextMenuShortcut>}
      </ContextMenuItem>
    </Fragment>
  ));
}
