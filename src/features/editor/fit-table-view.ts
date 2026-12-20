import { TableView } from "@tiptap/extension-table";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

/**
 * Tables always fit the page's text width, like Google Docs and Word. Column widths are stored in
 * px (by resizing or import), but are shown as shares of the page width, so a table never spills
 * past the right margin. Columns without a stored width get an average share.
 */
function fitColumns(node: ProseMirrorNode, colgroup: HTMLTableColElement, table: HTMLElement) {
  const widths: (number | null)[] = [];
  const row = node.firstChild;
  row?.forEach((cell) => {
    const { colspan, colwidth } = cell.attrs as { colspan: number; colwidth: number[] | null };
    for (let i = 0; i < colspan; i += 1) widths.push(colwidth?.[i] ?? null);
  });

  table.style.width = "";
  table.style.minWidth = "";
  const known = widths.filter((width): width is number => width !== null);
  const cols = [...colgroup.children] as HTMLElement[];
  if (known.length === 0) {
    for (const col of cols) col.style.removeProperty("width");
    return;
  }
  const average = known.reduce((sum, width) => sum + width, 0) / known.length;
  const total = widths.reduce<number>((sum, width) => sum + (width ?? average), 0);
  cols.forEach((col, i) => {
    col.style.removeProperty("min-width");
    col.style.width = `${((widths[i] ?? average) / total) * 100}%`;
  });
}

export class FitTableView extends TableView {
  constructor(...args: ConstructorParameters<typeof TableView>) {
    super(...args);
    fitColumns(this.node, this.colgroup, this.table);
  }

  override update(node: ProseMirrorNode) {
    if (!super.update(node)) return false;
    fitColumns(this.node, this.colgroup, this.table);
    return true;
  }
}
