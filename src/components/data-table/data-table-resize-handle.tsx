import type { Header, Table } from "@tanstack/react-table";
import { useState, type KeyboardEvent, type PointerEvent } from "react";

import { getColumnLabel } from "@/lib/data-table/values";

/** Narrowest a resizable column can get. */
const MIN_COLUMN_WIDTH = 48;
const KEY_STEP = 10;

function clampWidth<TData>(header: Header<TData, unknown>, width: number) {
  const { minSize, maxSize } = header.column.columnDef;
  const min = Math.max(minSize ?? 0, MIN_COLUMN_WIDTH);
  return Math.round(Math.min(Math.max(width, min), maxSize ?? Number.MAX_SAFE_INTEGER));
}

/**
 * The widest content in a column: shrinks the column for a moment and reads each cell's
 * `scrollWidth` (cells truncate, so their scroll width is their content width).
 */
function measureContentWidth(th: HTMLTableCellElement, columnId: string) {
  const table = th.closest("table");
  if (!table) return th.offsetWidth;
  const previous = th.style.width;
  th.style.width = `${MIN_COLUMN_WIDTH}px`;
  let widest = 0;
  for (const cell of table.querySelectorAll<HTMLElement>(
    `[data-column-id="${CSS.escape(columnId)}"]`,
  )) {
    widest = Math.max(widest, cell.scrollWidth);
  }
  th.style.width = previous;
  // One extra pixel so sub-pixel text never truncates.
  return widest + 1;
}

interface DataTableResizeHandleProps<TData> {
  table: Table<TData>;
  header: Header<TData, unknown>;
}

/**
 * Drag to resize a column, double-click to fit its content (again to reset it), or focus it and
 * use ←/→ (Shift for bigger steps). Sizes are saved with the table's preferences.
 */
export function DataTableResizeHandle<TData>({ table, header }: DataTableResizeHandleProps<TData>) {
  const [resizing, setResizing] = useState(false);
  const { column } = header;

  const setWidth = (width: number) =>
    table.setColumnSizing((sizing) => ({ ...sizing, [column.id]: clampWidth(header, width) }));

  const onPointerDown = (event: PointerEvent<HTMLHRElement>) => {
    if (event.button !== 0) return;
    const th = event.currentTarget.closest("th");
    if (!th) return;
    event.preventDefault();
    // Start from the rendered width: columns without a set size are wider than getSize().
    const startWidth = th.getBoundingClientRect().width;
    const startX = event.clientX;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    setResizing(true);

    const onMove = (move: globalThis.PointerEvent) => setWidth(startWidth + move.clientX - startX);
    const onEnd = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onEnd);
      handle.removeEventListener("pointercancel", onEnd);
      setResizing(false);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onEnd);
    handle.addEventListener("pointercancel", onEnd);
  };

  const onDoubleClick = (event: React.MouseEvent<HTMLHRElement>) => {
    const th = event.currentTarget.closest("th");
    if (!th) return;
    const fit = clampWidth(header, measureContentWidth(th, column.id));
    const current = table.getState().columnSizing[column.id];
    // A second double-click on a fitted column puts it back to its default width.
    if (current !== undefined && Math.abs(current - fit) <= 1) column.resetSize();
    else setWidth(fit);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLHRElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const th = event.currentTarget.closest("th");
    if (!th) return;
    event.preventDefault();
    const step = (event.shiftKey ? 5 : 1) * KEY_STEP * (event.key === "ArrowLeft" ? -1 : 1);
    setWidth(th.getBoundingClientRect().width + step);
  };

  return (
    // A focusable separator is the ARIA pattern for a resize handle.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <hr
      aria-orientation="vertical"
      aria-label={`Resize ${getColumnLabel(column)} column`}
      aria-valuenow={Math.round(column.getSize())}
      aria-valuemin={MIN_COLUMN_WIDTH}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable separator
      tabIndex={0}
      data-resizing={resizing || undefined}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onClick={(event) => event.stopPropagation()}
      // The resize cursor is what tells users the edge can be dragged.
      // oxlint-disable-next-line design/no-cursor-classes
      className="absolute inset-y-0 -right-1 z-2 m-0 h-auto w-2 border-0 cursor-col-resize touch-none outline-none select-none after:absolute after:inset-y-2 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:rounded-sm after:bg-transparent hover:after:bg-border focus-visible:after:bg-ring data-resizing:after:bg-ring"
    />
  );
}
