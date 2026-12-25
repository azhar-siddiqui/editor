import { TableView } from "@tiptap/extension-table";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { Decoration } from "@tiptap/pm/view";

/** A column's stored width in px, or null for one that was never sized. */
export type ColumnWidth = number | null;

/** Spec of the table decoration that previews column widths while one is dragged. */
export interface ColumnPreviewSpec {
  columnWidths?: ColumnWidth[];
}

/**
 * Tables always fit the page's text width, like Google Docs and Word. Column widths are stored in
 * px (by resizing or import), but are shown as shares of the page width, so a table never spills
 * past the right margin. Columns without a stored width get an average share.
 */
export function columnShares(widths: ColumnWidth[]): number[] {
  const known = widths.filter((width) => width !== null);
  if (known.length === 0) return widths.map(() => 1 / widths.length);
  const average = known.reduce((sum, width) => sum + width, 0) / known.length;
  const total = widths.reduce<number>((sum, width) => sum + (width ?? average), 0);
  return widths.map((width) => (width ?? average) / total);
}

/** The stored widths of a table's columns, read from its first row. */
export function storedColumnWidths(table: ProseMirrorNode): ColumnWidth[] {
  const widths: ColumnWidth[] = [];
  table.firstChild?.forEach((cell) => {
    const { colspan, colwidth } = cell.attrs as { colspan: number; colwidth: number[] | null };
    // 0 is how prosemirror-tables marks a column without a width inside a merged cell.
    for (let i = 0; i < colspan; i += 1) widths.push(colwidth?.[i] || null);
  });
  return widths;
}

function fitColumns(widths: ColumnWidth[], cols: HTMLElement[], table: HTMLElement) {
  table.style.width = "";
  table.style.minWidth = "";
  const sized = widths.some((width) => width !== null);
  const shares = columnShares(widths);
  cols.forEach((col, i) => {
    if (sized) col.style.removeProperty("min-width");
    if (sized) col.style.width = `${(shares[i] ?? 0) * 100}%`;
    else col.style.removeProperty("width");
  });
}

/** Fits a table from the editor's HTML, which has its column widths in px. */
export function fitTableElement(table: HTMLTableElement) {
  const cols = [...table.querySelectorAll<HTMLElement>(":scope > colgroup > col")];
  fitColumns(
    cols.map((col) => parseFloat(col.style.width) || null),
    cols,
    table,
  );
}

export class FitTableView extends TableView {
  constructor(...args: ConstructorParameters<typeof TableView>) {
    super(...args);
    this.fit(storedColumnWidths(this.node));
  }

  override update(node: ProseMirrorNode, decorations: readonly Decoration[] = []) {
    if (!super.update(node)) return false;
    const preview = decorations
      .map((decoration) => (decoration.spec as ColumnPreviewSpec).columnWidths)
      .find((widths) => widths !== undefined);
    this.fit(preview ?? storedColumnWidths(node));
    return true;
  }

  private fit(widths: ColumnWidth[]) {
    fitColumns(widths, [...this.colgroup.children] as HTMLElement[], this.table);
  }
}
