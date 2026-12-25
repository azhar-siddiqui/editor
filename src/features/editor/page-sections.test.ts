// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vite-plus/test";

import { createExtensions } from "./extensions";
import { orientationAt, pageSections, sectionsOf, setOrientation } from "./page-sections";

/** Four paragraphs; positions of their starts: 0, 5, 10, 15 ("<p>pN</p>" is 4 long). */
function make(content = "<p>p1</p><p>p2</p><p>p3</p><p>p4</p>") {
  return new Editor({ extensions: createExtensions(), content });
}

const startOf = (e: Editor, text: string) => {
  let found = -1;
  e.state.doc.forEach((node, offset) => {
    if (node.textContent === text) found = offset;
  });
  return found;
};

/** The document as a compact string: paragraphs by text, breaks as |P (page) or |L / |P. */
function shape(e: Editor) {
  const parts: string[] = [];
  e.state.doc.forEach((node) => {
    if (node.type.name === "sectionBreak")
      parts.push(node.attrs.orientation === "landscape" ? "§L" : "§P");
    else if (node.type.name === "pageBreak") parts.push("—");
    else parts.push(node.textContent);
  });
  return parts.join(" ");
}

describe("page sections", () => {
  it("numbers the section of every page", () => {
    const e = make();
    const { tr, first } = setOrientation(e.state, "portrait", {
      from: startOf(e, "p2"),
      to: startOf(e, "p3"),
      orientation: "landscape",
    });
    e.view.dispatch(tr);
    // The second page is taken up by a block that began on the first.
    const starts = [0, null, startOf(e, "p2"), startOf(e, "p3")];
    expect(pageSections(e.state.doc, first, starts)).toEqual([1, 1, 2, 3]);
    expect(pageSections(e.state.doc, first, [null])).toEqual([1]);
  });

  it("makes one page landscape and returns to portrait after it", () => {
    const e = make();
    const { tr, first } = setOrientation(e.state, "portrait", {
      from: startOf(e, "p2"),
      to: startOf(e, "p3"),
      orientation: "landscape",
    });
    e.view.dispatch(tr);
    expect(first).toBe("portrait");
    expect(shape(e)).toBe("p1 §L p2 §P p3 p4");
    expect(sectionsOf(e.state.doc, first).map((s) => s.orientation)).toEqual([
      "portrait",
      "landscape",
      "portrait",
    ]);
    expect(orientationAt(e.state.doc, startOf(e, "p2"), first)).toBe("landscape");
  });

  it("makes every page from here on landscape with one break", () => {
    const e = make();
    const { tr } = setOrientation(e.state, "portrait", {
      from: startOf(e, "p3"),
      to: null,
      orientation: "landscape",
    });
    e.view.dispatch(tr);
    expect(shape(e)).toBe("p1 p2 §L p3 p4");
  });

  it("reuses a page break at the boundary and keeps the user's page breaks", () => {
    const e = make('<p>p1</p><div data-type="page-break"></div><p>p2</p><p>p3</p>');
    const { tr } = setOrientation(e.state, "portrait", {
      from: startOf(e, "p2"),
      to: null,
      orientation: "landscape",
    });
    e.view.dispatch(tr);
    expect(shape(e)).toBe("p1 §L p2 p3");

    // Back to portrait: the section break becomes a page break again, not removed.
    const back = setOrientation(e.state, "portrait", {
      from: startOf(e, "p2"),
      to: null,
      orientation: "portrait",
    });
    e.view.dispatch(back.tr);
    expect(shape(e)).toBe("p1 — p2 p3");
  });

  it("applies to the whole document, turning section breaks into page breaks", () => {
    const e = make();
    e.view.dispatch(
      setOrientation(e.state, "portrait", {
        from: startOf(e, "p2"),
        to: startOf(e, "p3"),
        orientation: "landscape",
      }).tr,
    );
    const { tr, first } = setOrientation(e.state, "portrait", {
      from: 0,
      to: null,
      orientation: "landscape",
    });
    e.view.dispatch(tr);
    expect(first).toBe("landscape");
    expect(shape(e)).toBe("p1 — p2 — p3 p4");
  });

  it("merges a page into the neighbouring section with the same orientation", () => {
    const e = make();
    e.view.dispatch(
      setOrientation(e.state, "portrait", {
        from: startOf(e, "p2"),
        to: null,
        orientation: "landscape",
      }).tr,
    );
    // p1 becomes landscape too: no section break is needed any more.
    const { tr, first } = setOrientation(e.state, "portrait", {
      from: 0,
      to: startOf(e, "p2"),
      orientation: "landscape",
    });
    e.view.dispatch(tr);
    expect(first).toBe("landscape");
    expect(shape(e)).toBe("p1 — p2 p3 p4");
  });

  it("round-trips section breaks through HTML", () => {
    const e = make(
      '<p>a</p><div data-type="section-break" data-orientation="landscape"></div><p>b</p>',
    );
    expect(shape(e)).toBe("a §L b");
    const html = e.getHTML();
    expect(html).toContain('data-type="section-break"');
    expect(html).toContain('data-orientation="landscape"');
    expect(shape(make(html))).toBe("a §L b");
  });
});
