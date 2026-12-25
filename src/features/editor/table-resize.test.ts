// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vite-plus/test";

import { createExtensions } from "./extensions";
import { columnShares, fitTableElement } from "./fit-table-view";
import { moveColumnBorder, setColumnWidths, setRowHeight } from "./table-resize";

const MERGED =
  '<table><tbody><tr><td colspan="2"><p>a</p></td><td rowspan="2"><p>b</p></td></tr>' +
  "<tr><td><p>c</p></td><td><p>d</p></td></tr></tbody></table>";

const make = (content: string) => new Editor({ extensions: createExtensions(), content });

function colwidths(editor: Editor) {
  const found: unknown[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "tableCell") found.push(node.attrs.colwidth);
  });
  return found;
}

describe("moveColumnBorder", () => {
  it("moves space between the two columns beside the border", () => {
    expect(moveColumnBorder([200, 200, 200], 0, 50)).toEqual([250, 150, 200]);
    expect(moveColumnBorder([200, 200, 200], 1, -50)).toEqual([200, 150, 250]);
  });

  it("stops at the minimum width", () => {
    expect(moveColumnBorder([200, 200], 0, 900)).toEqual([368, 32]);
    expect(moveColumnBorder([200, 200], 0, -900)).toEqual([32, 368]);
  });

  it("doesn't shrink or jump a column that is already narrower", () => {
    expect(moveColumnBorder([20, 200], 0, -10)).toEqual([20, 200]);
  });

  it("leaves the table's right edge alone", () => {
    expect(moveColumnBorder([200, 200], 1, 50)).toEqual([200, 200]);
  });
});

describe("columnShares", () => {
  it("gives columns without a width the average", () => {
    expect(columnShares([null, null])).toEqual([0.5, 0.5]);
    expect(columnShares([100, 300, null])).toEqual([1 / 6, 1 / 2, 1 / 3]);
  });
});

describe("saving sizes", () => {
  it("stores every column's width, across merged cells", () => {
    const editor = make(MERGED);
    editor.view.dispatch(setColumnWidths(editor.state.tr, 0, [100.4, 200, 300]));
    expect(colwidths(editor)).toEqual([[100, 200], [300], [100], [200]]);
    const reopened = make(editor.getHTML());
    expect(colwidths(reopened)).toEqual(colwidths(editor));
    editor.commands.undo();
    expect(colwidths(editor)).toEqual([null, null, null, null]);
  });

  it("stores a row's height in the HTML, and clears it", () => {
    const editor = make(MERGED);
    editor.view.dispatch(setRowHeight(editor.state.tr, 0, 1, 80.2));
    const reopened = make(editor.getHTML());
    const rows = reopened.state.doc.firstChild!;
    expect([rows.child(0).attrs.height, rows.child(1).attrs.height]).toEqual([null, 80]);
    editor.view.dispatch(setRowHeight(editor.state.tr, 0, 1, null));
    expect(editor.getHTML()).not.toContain("height");
  });

  it("fits a printed table to the page", () => {
    const editor = make(MERGED);
    editor.view.dispatch(setColumnWidths(editor.state.tr, 0, [100, 100, 200]));
    const root = document.createElement("div");
    root.innerHTML = editor.getHTML();
    const table = root.querySelector("table")!;
    fitTableElement(table);
    expect(table.style.width).toBe("");
    expect([...table.querySelectorAll("col")].map((col) => col.style.width)).toEqual([
      "25%",
      "25%",
      "50%",
    ]);
  });
});
