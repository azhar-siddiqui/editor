import type { Row, Table } from "@tanstack/react-table";

/** The last row toggled without Shift, per table: the anchor for Shift-click ranges. */
const anchors = new WeakMap<object, string>();

/**
 * Selects or clears a row. With `extend` (Shift held), applies the same state to every row
 * between the anchor and this one on the current page, like a file manager.
 */
export function toggleRowSelection<TData>(
  table: Table<TData>,
  row: Row<TData>,
  selected: boolean,
  extend: boolean,
) {
  const rows = table.getRowModel().rows;
  const anchorId = anchors.get(table);
  const anchorIndex = anchorId === undefined ? -1 : rows.findIndex((r) => r.id === anchorId);
  const index = rows.findIndex((r) => r.id === row.id);

  if (!extend || anchorIndex === -1 || index === -1) {
    anchors.set(table, row.id);
    row.toggleSelected(selected);
    return;
  }

  const [start, end] = anchorIndex < index ? [anchorIndex, index] : [index, anchorIndex];
  const range = rows.slice(start, end + 1).filter((r) => r.getCanSelect());
  table.setRowSelection((current) => {
    const next = { ...current };
    for (const r of range) {
      if (selected) next[r.id] = true;
      else delete next[r.id];
    }
    return next;
  });
}

/** Number of selected rows (including ones hidden by the current filters). */
export function getSelectedCount<TData>(table: Table<TData>) {
  return Object.keys(table.getState().rowSelection).length;
}

export function clearSelection<TData>(table: Table<TData>) {
  table.resetRowSelection(true);
}
