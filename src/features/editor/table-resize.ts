import { Extension } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { TableMap, cellAround } from "@tiptap/pm/tables";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

import { columnShares, storedColumnWidths, type ColumnPreviewSpec } from "./fit-table-view";
import { RELAYOUT_META } from "./page-layout";

/**
 * Resizes table columns and rows by dragging their borders. A column border moves space between
 * the columns on its two sides, since tables always fill the page width (fit-table-view.ts). A
 * row border sets the row's minimum height; its text can still make it taller, like in Word.
 */

/** How close to a border the pointer must be, in screen px. */
const HANDLE_REACH = 5;
const MIN_COLUMN_WIDTH = 32;

/** The border under the pointer. */
interface Border {
  kind: "column" | "row";
  /** Position of the table node. */
  table: number;
  /** The column or row that ends at the border. */
  index: number;
}

interface ResizeState {
  border: Border | null;
  dragging: boolean;
  /** Sizes shown while dragging; saved to the document on release. */
  columnWidths?: number[];
  rowHeight?: number;
}

const IDLE: ResizeState = { border: null, dragging: false };

export const tableResizeKey = new PluginKey<ResizeState>("tableResize");

const resizeState = (state: EditorState) => tableResizeKey.getState(state) ?? IDLE;

function setResizeState(view: EditorView, next: ResizeState) {
  view.dispatch(view.state.tr.setMeta(tableResizeKey, next));
}

/** Column widths after moving the border after column `index` by `delta` px. */
export function moveColumnBorder(widths: number[], index: number, delta: number): number[] {
  const left = widths[index];
  const right = widths[index + 1];
  if (left === undefined || right === undefined) return widths;
  // Columns that are already narrower may stay so, but not shrink further.
  const lowest = -Math.max(0, left - MIN_COLUMN_WIDTH);
  const highest = Math.max(0, right - MIN_COLUMN_WIDTH);
  const moved = Math.min(highest, Math.max(lowest, delta));
  return widths.map((width, i) => {
    if (i === index) return width + moved;
    return i === index + 1 ? width - moved : width;
  });
}

/** Stores a width for every column, so none of them shifts when another one is resized. */
export function setColumnWidths(tr: Transaction, tablePos: number, widths: number[]) {
  const table = tr.doc.nodeAt(tablePos);
  if (!table) return tr;
  const map = TableMap.get(table);
  const rounded = widths.map(Math.round);
  for (const pos of new Set(map.map)) {
    const { left, right } = map.findCell(pos);
    tr.setNodeAttribute(tablePos + 1 + pos, "colwidth", rounded.slice(left, right));
  }
  return tr;
}

function rowPosition(table: ProseMirrorNode, tablePos: number, index: number) {
  let pos = tablePos + 1;
  for (let i = 0; i < index; i += 1) pos += table.child(i).nodeSize;
  return pos;
}

/** Stores a row's minimum height; null lets its content decide. */
export function setRowHeight(
  tr: Transaction,
  tablePos: number,
  index: number,
  height: number | null,
) {
  const table = tr.doc.nodeAt(tablePos);
  if (!table || index >= table.childCount) return tr;
  return tr.setNodeAttribute(
    rowPosition(table, tablePos, index),
    "height",
    height === null ? null : Math.round(height),
  );
}

function borderAt(view: EditorView, event: MouseEvent): Border | null {
  const element = event.target instanceof Element ? event.target.closest("td, th") : null;
  if (!element || !view.dom.contains(element) || element.closest(".page-spacer")) return null;
  const $cell = cellAround(view.state.doc.resolve(view.posAtDOM(element, 0)));
  if (!$cell) return null;

  const map = TableMap.get($cell.node(-1));
  const cell = map.findCell($cell.pos - $cell.start(-1));
  const table = $cell.before(-1);
  const rect = element.getBoundingClientRect();

  // The table's outer left and right edges stay at the page margins.
  if (rect.right - event.clientX <= HANDLE_REACH && cell.right < map.width)
    return { kind: "column", table, index: cell.right - 1 };
  if (event.clientX - rect.left <= HANDLE_REACH && cell.left > 0)
    return { kind: "column", table, index: cell.left - 1 };
  if (rect.bottom - event.clientY <= HANDLE_REACH)
    return { kind: "row", table, index: cell.bottom - 1 };
  // At the top of a page, the row above ends on the page before.
  const afterPageGap = element.parentElement?.previousElementSibling?.matches(".page-spacer");
  if (event.clientY - rect.top <= HANDLE_REACH && cell.top > 0 && !afterPageGap)
    return { kind: "row", table, index: cell.top - 1 };
  return null;
}

const sameBorder = (a: Border | null, b: Border | null) =>
  a?.kind === b?.kind && a?.table === b?.table && a?.index === b?.index;

/** Highlights the border, and previews the size while it is dragged. */
function decorations(state: EditorState) {
  const { border, columnWidths, rowHeight } = resizeState(state);
  const table = border && state.doc.nodeAt(border.table);
  if (!border || !table) return DecorationSet.empty;

  const map = TableMap.get(table);
  const found: Decoration[] = [];
  for (const pos of new Set(map.map)) {
    const cell = map.findCell(pos);
    if ((border.kind === "column" ? cell.right : cell.bottom) - 1 !== border.index) continue;
    const cellEnd = border.table + 1 + pos + (table.nodeAt(pos)?.nodeSize ?? 0) - 1;
    found.push(
      Decoration.widget(
        cellEnd,
        () => {
          const handle = document.createElement("div");
          handle.className = `${border.kind}-resize-handle`;
          return handle;
        },
        { key: `${border.kind}-resize-handle` },
      ),
    );
  }
  if (columnWidths) {
    const spec: ColumnPreviewSpec = { columnWidths };
    found.push(Decoration.node(border.table, border.table + table.nodeSize, {}, spec));
  }
  if (rowHeight !== undefined) {
    const pos = rowPosition(table, border.table, border.index);
    // A variable (editor.css), so that removing the preview leaves the row's own height alone.
    found.push(
      Decoration.node(pos, pos + table.child(border.index).nodeSize, {
        style: `--row-height: ${rowHeight}px`,
      }),
    );
  }
  return DecorationSet.create(state.doc, found);
}

function rowElement(view: EditorView, { table: tablePos, index }: Border) {
  const table = view.state.doc.nodeAt(tablePos);
  const element = table && view.nodeDOM(rowPosition(table, tablePos, index));
  return element instanceof HTMLElement ? element : null;
}

/** Saves the previewed size as one undo step. */
function commit(view: EditorView) {
  const { border, columnWidths, rowHeight } = resizeState(view.state);
  const tr = view.state.tr.setMeta(tableResizeKey, IDLE);
  if (border && columnWidths) setColumnWidths(closeHistory(tr), border.table, columnWidths);
  if (border && rowHeight !== undefined) {
    // Dragged to less than its content needs: the row goes back to fitting its content.
    const fitsContent = (rowElement(view, border)?.offsetHeight ?? 0) > rowHeight + 1;
    setRowHeight(closeHistory(tr), border.table, border.index, fitsContent ? null : rowHeight);
  }
  view.dispatch(tr);
}

/** Follows the pointer until it is released or Escape is pressed. Returns false if it can't. */
function startDrag(view: EditorView, start: MouseEvent, border: Border, signal: AbortController) {
  const node = view.state.doc.nodeAt(border.table);
  const wrapper = view.nodeDOM(border.table);
  const table = wrapper instanceof HTMLElement ? wrapper.querySelector("table") : null;
  const row = border.kind === "row" ? rowElement(view, border) : null;
  if (!node || !table || (border.kind === "row" && !row)) return false;

  // Undo the zoom transform: sizes are in unscaled CSS pixels.
  const scale = table.getBoundingClientRect().width / table.offsetWidth || 1;
  const widths = columnShares(storedColumnWidths(node)).map((share) => share * table.offsetWidth);
  const height = row?.offsetHeight ?? 0;

  const end = (save: boolean) => {
    signal.abort();
    if (view.isDestroyed) return;
    if (save) commit(view);
    // The pages were laid out around the preview.
    else view.dispatch(view.state.tr.setMeta(tableResizeKey, IDLE).setMeta(RELAYOUT_META, true));
  };
  const move = (event: MouseEvent) => {
    // The document changed under the drag, so the border may be gone.
    if (!resizeState(view.state).dragging) return end(false);
    // Released outside the window.
    if (event.buttons === 0) return end(true);
    const next: ResizeState = { border, dragging: true };
    if (border.kind === "column") {
      const delta = (event.clientX - start.clientX) / scale;
      next.columnWidths = moveColumnBorder(widths, border.index, delta);
    } else {
      next.rowHeight = Math.max(1, height + (event.clientY - start.clientY) / scale);
    }
    setResizeState(view, next);
  };
  const cancel = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    end(false);
  };
  window.addEventListener("mousemove", move, { signal: signal.signal });
  window.addEventListener("mouseup", () => end(true), { signal: signal.signal });
  window.addEventListener("keydown", cancel, { signal: signal.signal, capture: true });
  setResizeState(view, { border, dragging: true });
  return true;
}

function tableResizePlugin() {
  let drag: AbortController | null = null;
  return new Plugin<ResizeState>({
    key: tableResizeKey,
    state: {
      init: () => IDLE,
      apply: (tr, previous) => {
        const next = tr.getMeta(tableResizeKey) as ResizeState | undefined;
        return next ?? (tr.docChanged ? IDLE : previous);
      },
    },
    view: () => ({ destroy: () => drag?.abort() }),
    props: {
      attributes: (state): Record<string, string> => {
        const { border } = resizeState(state);
        return border ? { class: `${border.kind}-resize-cursor` } : {};
      },
      decorations,
      handleDOMEvents: {
        mousemove: (view, event) => {
          const { border, dragging } = resizeState(view.state);
          // A held button is selecting text, not looking for a border.
          if (dragging || event.buttons !== 0) return false;
          const next = view.editable ? borderAt(view, event) : null;
          if (!sameBorder(border, next)) setResizeState(view, { border: next, dragging: false });
          return false;
        },
        mouseleave: (view) => {
          const { border, dragging } = resizeState(view.state);
          if (border && !dragging) setResizeState(view, IDLE);
          return false;
        },
        mousedown: (view, event) => {
          const { border } = resizeState(view.state);
          if (!border || event.button !== 0 || !view.editable) return false;
          drag?.abort();
          drag = new AbortController();
          if (!startDrag(view, event, border, drag)) return false;
          event.preventDefault();
          return true;
        },
      },
    },
  });
}

export const TableResize = Extension.create({
  name: "tableResize",

  addGlobalAttributes() {
    return [
      {
        types: ["tableRow"],
        attributes: {
          /** Minimum height in px; null fits the content. */
          height: {
            default: null,
            parseHTML: (element) => {
              const match = /^(\d+(?:\.\d+)?)px$/.exec(element.style.height);
              return match ? Number(match[1]) : null;
            },
            renderHTML: ({ height }) =>
              typeof height === "number" ? { style: `height: ${height}px` } : {},
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [tableResizePlugin()];
  },
});
