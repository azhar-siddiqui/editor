import type { Row, Table } from "@tanstack/react-table";
import { useEffect, useRef, useState, type RefObject } from "react";

import { clearSelection, getSelectedCount, toggleRowSelection } from "@/lib/data-table/selection";

export interface TableShortcut {
  key: string;
  mod?: boolean;
  shift?: boolean;
  /** Key cap text when it differs from `key`. */
  label?: string;
}

/** Table-wide shortcuts. Controls opt in with `data-table-shortcut="<name>"`. */
export const TABLE_SHORTCUTS = {
  search: { key: "f", mod: true },
  filter: { key: "f", mod: true, shift: true },
  sort: { key: "s", mod: true, shift: true },
  export: { key: "e", mod: true },
} satisfies Record<string, TableShortcut>;

export type TableShortcutTarget = keyof typeof TABLE_SHORTCUTS;

/** Props that make a control reachable from its shortcut, e.g. `{...shortcutTarget("sort")}`. */
export function shortcutTarget(name: TableShortcutTarget) {
  return { "data-table-shortcut": name };
}

function matches(event: KeyboardEvent, shortcut: TableShortcut) {
  return (
    event.key.toLowerCase() === shortcut.key &&
    (event.metaKey || event.ctrlKey) === Boolean(shortcut.mod) &&
    event.shiftKey === Boolean(shortcut.shift) &&
    !event.altKey
  );
}

/** The controls in a table's toolbar that shortcuts can reach. */
export function getShortcutTargets(root: HTMLElement) {
  const names = new Set<string>();
  for (const element of root.querySelectorAll<HTMLElement>("[data-table-shortcut]")) {
    if (element.dataset.tableShortcut) names.add(element.dataset.tableShortcut);
  }
  return (Object.keys(TABLE_SHORTCUTS) as TableShortcutTarget[]).filter((name) => names.has(name));
}

/** Focuses (search) or clicks (menus) a table's shortcut target. False if there is none. */
export function runTableShortcut(root: HTMLElement, name: TableShortcutTarget) {
  const target = root.querySelector<HTMLElement>(`[data-table-shortcut="${name}"]`);
  if (!target || (target as HTMLButtonElement).disabled) return false;
  if (target instanceof HTMLInputElement) {
    target.focus();
    target.select();
  } else {
    target.click();
  }
  return true;
}

/**
 * The table shortcuts act on: the one holding focus, else the one used last. Two tables on a
 * screen never both react.
 */
let activeRoot: HTMLElement | null = null;

const isEditable = (element: Element | null) =>
  element?.closest("input, textarea, select, [contenteditable=true]") != null;

/** True while a popup (menu, popover, select, dialog) is open: keys belong to it. */
const isPopupOpen = () => document.querySelector("[data-open]") !== null;

interface UseTableKeyboardOptions<TData> {
  table: Table<TData>;
  rootRef: RefObject<HTMLElement | null>;
  /** Enter on a focused row. */
  onOpenRow?: (row: Row<TData>) => void;
  /** Delete / Backspace: the selected rows, or the focused one. */
  onDeleteRows?: (rows: Row<TData>[]) => void;
  /** Virtualized tables: render the row at this index (on the current page) so it can take focus. */
  scrollToIndex?: (index: number) => void;
}

/**
 * Keyboard support for a data table:
 * - ⌘/Ctrl+F search, ⇧⌘F filters, ⇧⌘S sort, ⌘E export (controls marked with `shortcutTarget`)
 * - ↑/↓ move between rows, Shift+↑/↓ extend the selection, Space toggles the focused row
 * - ⌘/Ctrl+A selects the page, Enter opens the row, Delete removes, Esc clears the selection
 *
 * Returns the focused row id, for roving `tabIndex` on rows.
 */
export function useTableKeyboard<TData>({
  table,
  rootRef,
  onOpenRow,
  onDeleteRows,
  scrollToIndex,
}: UseTableKeyboardOptions<TData>) {
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const handlers = useRef({ table, onOpenRow, onDeleteRows, scrollToIndex, focusedRowId });
  useEffect(() => {
    handlers.current = { table, onOpenRow, onDeleteRows, scrollToIndex, focusedRowId };
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (!activeRoot?.isConnected) activeRoot = root;

    const activate = () => {
      activeRoot = root;
    };
    // Track the row that has focus (rows are focusable with tabIndex -1/0).
    const onFocusIn = (event: FocusEvent) => {
      activate();
      const row = (event.target as HTMLElement).closest<HTMLElement>("tr[data-row-id]");
      if (row?.dataset.rowId && event.target === row) setFocusedRowId(row.dataset.rowId);
    };

    const rowElement = (id: string) =>
      root.querySelector<HTMLElement>(`tr[data-row-id="${CSS.escape(id)}"]`);

    /** `position` is the row's index on the current page. */
    const focusRow = (row: Row<TData>, position: number) => {
      const element = rowElement(row.id);
      // Update now, not on the next render: keys can repeat faster than React renders.
      handlers.current.focusedRowId = row.id;
      setFocusedRowId(row.id);
      if (element) {
        element.focus({ preventScroll: true });
        // Instant, not the viewport's smooth scrolling: key repeat must not outrun the list.
        element.scrollIntoView({ block: "nearest", behavior: "instant" });
        return;
      }
      // Virtualized and off screen: scroll it into the rendered window, then focus it once
      // it has rendered (a few frames at most).
      handlers.current.scrollToIndex?.(position);
      const focusWhenRendered = (framesLeft: number) => {
        if (handlers.current.focusedRowId !== row.id) return;
        const rendered = rowElement(row.id);
        if (rendered) rendered.focus({ preventScroll: true });
        else if (framesLeft > 0) requestAnimationFrame(() => focusWhenRendered(framesLeft - 1));
      };
      requestAnimationFrame(() => focusWhenRendered(10));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || root !== activeRoot || isPopupOpen()) return;
      const { table: current, onOpenRow: open, onDeleteRows: remove } = handlers.current;
      const focusInside = root.contains(document.activeElement);
      const focusIdle = document.activeElement === document.body || document.activeElement === null;
      // Another table (or any other control) owns the keys while it has focus.
      if (!focusInside && !focusIdle) return;

      for (const [name, shortcut] of Object.entries(TABLE_SHORTCUTS)) {
        if (matches(event, shortcut) && runTableShortcut(root, name as TableShortcutTarget)) {
          event.preventDefault();
          return;
        }
      }

      const target = event.target as HTMLElement;
      const rows = current.getRowModel().rows;
      const focusedId = handlers.current.focusedRowId;
      const focusedIndex = focusedId ? rows.findIndex((row) => row.id === focusedId) : -1;
      const focused = focusedIndex === -1 ? undefined : rows[focusedIndex];
      const onRow = target.matches("tr[data-row-id]");
      const inSearch = target.matches('[data-table-shortcut="search"]');

      if (event.key === "Escape" && !isEditable(target) && getSelectedCount(current) > 0) {
        event.preventDefault();
        clearSelection(current);
        return;
      }

      // ↓ from the search box moves into the rows.
      if (inSearch && event.key === "ArrowDown") {
        const first = rows[0];
        if (first) {
          event.preventDefault();
          focusRow(first, 0);
        }
        return;
      }
      if (isEditable(target) || !(onRow || target === root || focusIdle)) return;

      switch (event.key) {
        case "ArrowDown":
        case "ArrowUp": {
          const step = event.key === "ArrowDown" ? 1 : -1;
          const nextIndex = focusedIndex === -1 ? 0 : focusedIndex + step;
          const next = rows[nextIndex];
          if (!next) return;
          event.preventDefault();
          if (event.shiftKey && focused) {
            // Anchor on the focused row the first time, then extend to the next one.
            if (!focused.getIsSelected()) toggleRowSelection(current, focused, true, false);
            toggleRowSelection(current, next, true, true);
          }
          focusRow(next, nextIndex);
          return;
        }
        case " ":
          if (!focused || !onRow) return;
          event.preventDefault();
          toggleRowSelection(current, focused, !focused.getIsSelected(), false);
          return;
        case "Enter":
          if (!focused || !onRow || !open) return;
          event.preventDefault();
          open(focused);
          return;
        case "Delete":
        case "Backspace": {
          if (!remove || (!focused && getSelectedCount(current) === 0)) return;
          event.preventDefault();
          const selected = current.getSelectedRowModel().rows;
          remove(selected.length > 0 ? selected : focused ? [focused] : []);
          return;
        }
        case "a":
          if (!(event.metaKey || event.ctrlKey) || event.shiftKey) return;
          event.preventDefault();
          current.toggleAllPageRowsSelected(true);
          return;
        default:
          return;
      }
    };

    root.addEventListener("pointerdown", activate);
    root.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      root.removeEventListener("pointerdown", activate);
      root.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKeyDown);
      if (activeRoot === root) activeRoot = null;
    };
  }, [rootRef]);

  return focusedRowId;
}
