// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it, vi } from "vite-plus/test";

// Node build of mammoth lacks the browser build's arrayBuffer input; adapt it for the test only.
vi.mock("mammoth", async (load) => {
  const real = (await load()) as { default: Record<string, (...a: unknown[]) => unknown> };
  const m = real.default;
  return {
    default: {
      ...m,
      convertToHtml: (input: { arrayBuffer: ArrayBuffer }, opts: unknown) =>
        m.convertToHtml!({ buffer: Buffer.from(input.arrayBuffer) }, opts),
    },
  };
});

import { exportDocx } from "./export-docx";
import { marginBands, type HeaderFooterSettings } from "./header-footer";
import {
  createExtensions,
  getBlockSpacing,
  getBullet,
  getDocumentStyle,
  getNumbering,
} from "./extensions";
import { importDocx } from "./import-docx";
import { INITIAL_CONTENT } from "./initial-content";
import { useDocumentSettings } from "./use-document-settings";

const SETUP = {
  title: "T",
  width: 816,
  height: 1056,
  marginTop: 96,
  marginBottom: 96,
  marginLeft: 96,
  marginRight: 96,
  landscape: false,
  headingColor: "#222222",
  headingFont: "Inter",
  bodyFont: "Inter",
  paragraphSpacingEm: 0.5,
};

async function roundTrip(e: Editor) {
  const blob = await exportDocx({ ...SETUP, doc: e.getJSON() });
  return importDocx(new File([await blob.arrayBuffer()], "t.docx"));
}

async function documentXml(e: Editor) {
  const blob = await exportDocx({ ...SETUP, doc: e.getJSON() });
  return strFromU8(unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"]!);
}

function make(content = "<p>Hello world</p>") {
  return new Editor({ extensions: createExtensions(), content });
}
const selectAll = (e: Editor) => e.commands.selectAll();

describe("editor commands", () => {
  it("loads initial content", () => {
    const e = make(INITIAL_CONTENT);
    expect(e.getText().length).toBeGreaterThan(0);
  });

  it("marks", () => {
    const e = make();
    selectAll(e);
    e.chain()
      .toggleBold()
      .toggleItalic()
      .toggleUnderline()
      .toggleStrike()
      .toggleSuperscript()
      .run();
    const html = e.getHTML();
    for (const t of ["<strong>", "<em>", "<u>", "<s>", "<sup>"]) expect(html).toContain(t);
  });

  it("font family/size/color/highlight survive HTML", () => {
    const e = make();
    selectAll(e);
    e.chain()
      .setFontFamily("Georgia")
      .setFontSize("20px")
      .setColor("#ff0000")
      .setHighlight({ color: "#ffff00" })
      .run();
    const html = e.getHTML();
    const e2 = make(html);
    expect(e2.getHTML()).toBe(html);
    expect(html).toMatch(/Georgia/);
    expect(html).toMatch(/20px/);
  });

  it("alignment", () => {
    const e = make();
    e.commands.setTextAlign("center");
    expect(e.getHTML()).toContain("text-align: center");
  });

  it("document styles", () => {
    const e = make();
    for (const s of [
      "heading-1",
      "heading-2",
      "heading-3",
      "title",
      "subtitle",
      "quote",
      "no-spacing",
      "subtle-emphasis",
      "normal",
    ] as const) {
      expect(e.commands.setDocumentStyle(s)).toBe(true);
      expect(getDocumentStyle(e)).toBe(s);
      // survives html round-trip
      expect(getDocumentStyle(make(e.getHTML()))).toBe(s);
    }
  });

  it("indent / outdent paragraphs", () => {
    const e = make();
    e.commands.indent();
    e.commands.indent();
    expect(make(e.getHTML()).getJSON().content?.[0]?.attrs?.indent).toBe(2);
    e.commands.outdent();
    expect(e.getJSON().content?.[0]?.attrs?.indent).toBe(1);
  });

  it("numbering library", () => {
    const e = make();
    e.commands.setNumbering("upper-alpha" as never);
    expect(getNumbering(e)).toBe("upper-alpha");
    expect(getNumbering(make(e.getHTML()))).toBe("upper-alpha");
    e.commands.setNumbering(null);
    expect(getNumbering(e)).toBeNull();
  });

  it("bullet library", () => {
    const e = make();
    e.commands.setBullet("square" as never);
    expect(getBullet(e)).toBe("square");
    expect(getBullet(make(e.getHTML()))).toBe("square");
    e.commands.setBullet(null);
    expect(getBullet(e)).toBeNull();
  });

  it("switch bullet -> numbering", () => {
    const e = make();
    e.commands.setBullet("disc" as never);
    e.commands.setNumbering("decimal" as never);
    expect(getNumbering(e)).toBe("decimal");
    expect(getBullet(e)).toBeNull();
  });

  it("block spacing", () => {
    const e = make();
    e.commands.setBlockSpacing({ lineSpacing: "1.5", spacingBefore: 12, spacingAfter: 6 });
    expect(getBlockSpacing(e)).toEqual({ lineSpacing: "1.5", spacingBefore: 12, spacingAfter: 6 });
    expect(getBlockSpacing(make(e.getHTML()))).toEqual({
      lineSpacing: "1.5",
      spacingBefore: 12,
      spacingAfter: 6,
    });
    e.commands.setBlockSpacing({ lineSpacing: "24px" });
    expect(getBlockSpacing(make(e.getHTML())).lineSpacing).toBe("24px");
    // heading too
    e.commands.setDocumentStyle("heading-1");
    e.commands.setBlockSpacing({ spacingAfter: 0 });
    expect(getBlockSpacing(make(e.getHTML())).spacingAfter).toBe(0);
  });

  it("tables, task list, image, link, page break", () => {
    const e = make();
    expect(e.commands.insertTable({ rows: 3, cols: 4, withHeaderRow: true })).toBe(true);
    expect(e.getHTML()).toContain("<table");
    e.commands.setTextSelection(e.state.doc.content.size - 1);
    expect(e.chain().focus("end").toggleTaskList().run()).toBe(true);
    expect(e.commands.setImage({ src: "data:image/png;base64,iVBORw0KGgo=" })).toBe(true);
    expect(e.commands.insertContent({ type: "pageBreak" })).toBe(true);
    const html = e.getHTML();
    expect(make(html).getHTML()).toBe(html);
  });

  it("character count", () => {
    const e = make("<p>one two three</p>");
    expect(e.storage.characterCount.words()).toBe(3);
  });
});

describe("word round trip", () => {
  it("exports and re-imports", async () => {
    const e = make(INITIAL_CONTENT);
    e.commands.focus("end");
    e.commands.insertContent(
      "<ol><li><p>first</p></li><li><p>second</p></li></ol><ul><li><p>bul</p></li></ul>",
    );
    e.commands.insertContent(
      '<p><strong>BoldText</strong> <em>ItalText</em> <span style="color: #ff0000">RedText</span></p>',
    );
    e.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: false });
    e.commands.setBlockSpacing({ lineSpacing: "2", spacingBefore: 10, spacingAfter: 20 });
    const blob = await exportDocx({
      doc: e.getJSON(),
      title: "T",
      width: 816,
      height: 1056,
      marginTop: 96,
      marginBottom: 96,
      marginLeft: 96,
      marginRight: 96,
      landscape: false,
      headingColor: "#222222",
      headingFont: "Inter",
      bodyFont: "Inter",
      paragraphSpacingEm: 0.5,
    });
    expect(blob.size).toBeGreaterThan(1000);
    const file = new File([await blob.arrayBuffer()], "t.docx");
    const { html, lossy } = await importDocx(file);
    expect(lossy).toBe(false);
    for (const t of ["BoldText", "ItalText", "RedText", "first", "second", "bul"])
      expect(html).toContain(t);
    expect(html).toMatch(/<strong>BoldText/);
    expect(html).toMatch(/<ol/);
    expect(html).toMatch(/<ul/);
    expect(html).toMatch(/<table/);
    const back = make(html);
    expect(back.getText()).toContain("RedText");
  });

  it("exports the header, footer and page number fields", async () => {
    const settings: HeaderFooterSettings = {
      differentFirstPage: true,
      differentOddEven: true,
      firstHeader: { text: "Cover page", align: "center" },
      firstFooter: { text: "", align: "left" },
      evenHeader: { text: "Even pages", align: "left" },
      evenFooter: { text: "", align: "left" },
      headerFromTopMm: 12.5,
      footerFromBottomMm: 12.5,
      headerText: "Quarterly report",
      headerAlign: "left",
      headerRuns: [
        { text: "Quarterly ", marks: [] },
        {
          text: "report",
          marks: [
            { type: "bold" },
            { type: "textStyle", attrs: { fontFamily: "Georgia, serif", fontSize: "24px" } },
          ],
        },
      ],
      footerText: "",
      footerAlign: "left",
      pageNumbers: "bottom-outside",
      pageNumberFormat: "page-of",
      numberFirstPage: false,
      pageNumberStyle: "lower-roman",
      pageNumberStart: 3,
    };
    const e = make("<p>See page </p>");
    e.commands.focus("end");
    e.commands.insertPageNumber("plain");
    expect(e.getHTML()).toContain('data-type="page-number"');
    const blob = await exportDocx({
      ...SETUP,
      doc: e.getJSON(),
      headerFooter: {
        margins: marginBands(settings),
        headerOffset: 47,
        footerOffset: 30,
        oddEven: true,
        differentFirst: true,
        pageNumberStyle: "lower-roman",
        pageNumberStart: 3,
      },
    });
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const xml = (pattern: RegExp) =>
      Object.keys(files)
        .filter((n) => pattern.test(n))
        .map((n) => strFromU8(files[n]!))
        .join("\n");
    for (const text of ["Quarterly ", "Cover page", "Even pages"])
      expect(xml(/^word\/header\d*\.xml$/)).toContain(text);
    const formatted = xml(/^word\/header\d*\.xml$/)
      .split("<w:r>")
      .find((run) => run.includes(">report<"));
    expect(formatted).toContain("<w:b/>");
    expect(formatted).toContain('w:ascii="Georgia"');
    expect(formatted).toContain('<w:sz w:val="36"/>');
    expect(xml(/^word\/footer\d*\.xml$/)).toContain("NUMPAGES");
    const documentXml = xml(/^word\/document\.xml$/);
    expect(documentXml).toContain("<w:titlePg");
    expect(documentXml).toMatch(/w:pgMar[^>]*w:header="705"/);
    expect(documentXml).toMatch(/w:pgMar[^>]*w:footer="450"/);
    expect(documentXml).toMatch(/w:pgNumType[^>]*w:start="3"/);
    expect(documentXml).toMatch(/w:pgNumType[^>]*lowerRoman/);
    expect(documentXml).toContain('w:type="even"');
    // The field in the text becomes a PAGE field.
    expect(documentXml).toContain("PAGE");
    expect(xml(/^word\/settings\.xml$/)).toContain("evenAndOddHeaders");
  });

  it("keeps font weights apart from bold, through HTML and Word", async () => {
    const e = make("<p>light medium semi</p>");
    e.commands.setTextSelection({ from: 1, to: 6 });
    e.commands.setFontWeight(300);
    e.commands.setTextSelection({ from: 7, to: 13 });
    e.commands.setFontWeight(500);
    e.commands.setTextSelection({ from: 14, to: 18 });
    e.commands.setFontWeight(600);
    const html = e.getHTML();
    expect(html).toContain('data-font-weight="300"');
    // Reloading keeps Medium as a weight, not the Bold mark.
    const back = make(html);
    expect(back.getHTML()).toContain('data-font-weight="500"');
    expect(back.getHTML()).not.toContain("<strong>");
    const xml = await documentXml(e);
    expect(xml).toContain('w:ascii="Inter Light"');
    expect(xml).toContain('w:ascii="Inter Medium"');
    expect(xml).toMatch(/<w:b\/>[\s\S]*semi/);
  });

  it("round-trips Heading 4–6 and the new paragraph styles", async () => {
    const e = make(
      "<h4>Four</h4><h6>Six</h6>" +
        '<p data-style="intense-quote">IQ</p><p data-style="caption">Cap</p>' +
        '<p data-style="intense-emphasis">IE</p>',
    );
    e.commands.setTextSelection(2);
    expect(getDocumentStyle(e)).toBe("heading-4");
    const { html } = await roundTrip(e);
    expect(html).toMatch(/<h4[^>]*>Four/);
    expect(html).toMatch(/<h6[^>]*>Six/);
    expect(html).toMatch(/data-style="intense-quote"[^>]*>IQ/);
    expect(html).toMatch(/data-style="caption"[^>]*>Cap/);
    expect(html).toMatch(/data-style="intense-emphasis"[^>]*>IE/);
  });

  it("exports the page, text and accent colors", async () => {
    const blob = await exportDocx({
      ...SETUP,
      doc: make("<p>Hi</p>").getJSON(),
      pageColor: "#fff8e1",
      textColor: "#333333",
      accentColor: "#0055aa",
    });
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(strFromU8(files["word/document.xml"]!)).toMatch(/<w:background[^>]*fff8e1/i);
    const styles = strFromU8(files["word/styles.xml"]!);
    expect(styles).toMatch(/w:color w:val="333333"/i);
    expect(styles).toMatch(/w:color w:val="0055aa"/i);
  });

  it("exports page borders and a watermark, with or without headers", async () => {
    const unzip = async (extra: Partial<Parameters<typeof exportDocx>[0]>) => {
      const blob = await exportDocx({
        ...SETUP,
        doc: make("<p>Hi</p>").getJSON(),
        watermark: 'A & "B"',
        pageBorder: "double",
        ...extra,
      });
      const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
      return Object.entries(files).map(([name, data]) => ({ name, xml: strFromU8(data) }));
    };
    const isHeader = ({ name }: { name: string }) => /word\/header\d+\.xml/.test(name);

    const plain = await unzip({});
    const body = plain.find(({ name }) => name === "word/document.xml")!.xml;
    expect(body).toMatch(/<w:pgBorders[^>]*w:offsetFrom="page"/);
    expect(body).toMatch(/<w:top w:val="double"[^>]*w:space="24"/);
    expect(plain.filter(isHeader)).toHaveLength(1);

    const settings = {
      ...useDocumentSettings.getInitialState(),
      headerText: "Report",
      differentFirstPage: true,
      differentOddEven: true,
    };
    const headers = (
      await unzip({
        headerFooter: {
          margins: marginBands(settings),
          headerOffset: 47,
          footerOffset: 47,
          oddEven: true,
          differentFirst: true,
          pageNumberStyle: "decimal",
          pageNumberStart: 1,
        },
      })
    ).filter(isHeader);
    expect(headers).toHaveLength(3);
    for (const { xml } of headers) {
      const shapes = new DOMParser().parseFromString(xml, "text/xml");
      expect(shapes.querySelector("parsererror")).toBeNull();
      expect(xml).toMatch(/<v:textpath[^>]*string="A &(amp|#38); &(quot|#34);B&(quot|#34);"/);
    }
  });

  it("exports a landscape section between portrait pages", async () => {
    const e = make(
      '<p>first</p><div data-type="section-break" data-orientation="landscape"></div><p>wide</p><div data-type="section-break" data-orientation="portrait"></div><p>last</p>',
    );
    const xml = await documentXml(e);
    expect(xml.match(/<w:sectPr/g)).toHaveLength(3);
    expect(xml.match(/w:orient="landscape"/g)).toHaveLength(1);
    // Word keeps a section's properties in its last paragraph: "wide" ends the landscape one.
    const paragraphs = xml.split("</w:p>");
    expect(paragraphs.find((p) => p.includes("wide"))).toContain('w:orient="landscape"');
    expect(paragraphs.find((p) => p.includes("first"))).toContain('w:orient="portrait"');
  });

  it("keeps plain table rows out of the header", async () => {
    const e = make(
      "<table><tbody><tr><td><p>a</p></td><td><p>b</p></td></tr><tr><td><p>c</p></td><td><p>d</p></td></tr></tbody></table>",
    );
    const { html } = await roundTrip(e);
    expect(html).not.toContain("<th");
    expect(html).toContain("<td");
  });

  it("keeps a real header row", async () => {
    const e = make();
    e.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true });
    const { html } = await roundTrip(e);
    expect(html.match(/<th[ >]/g)).toHaveLength(2);
  });

  it("exports column widths and row heights", async () => {
    const xml = await documentXml(
      make(
        '<table><tbody><tr style="height: 80px"><td rowspan="2" colwidth="156"><p>a</p></td><td colwidth="468"><p>b</p></td></tr><tr><td colwidth="468"><p>c</p></td></tr></tbody></table>',
      ),
    );
    expect(xml).toMatch(/<w:gridCol w:w="2340"\/><w:gridCol w:w="7020"\/>/);
    // The second row's only cell sits in the second column, under the merged one.
    expect(xml.match(/<w:tcW[^>]*w:w="7020"/g)).toHaveLength(2);
    expect(xml).toMatch(/<w:trHeight[^>]*w:val="1200"/);
    expect(xml.match(/<w:trHeight/g)).toHaveLength(1);
  });

  it("exports the start number of a numbered list", async () => {
    const xml = await documentXml(make('<ol start="3"><li><p>third</p></li></ol>'));
    expect(xml).toContain("third");
    const numbering = await exportDocx({
      ...SETUP,
      doc: make('<ol start="3"><li><p>third</p></li></ol>').getJSON(),
    }).then(async (blob) =>
      strFromU8(unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/numbering.xml"]!),
    );
    expect(numbering).toMatch(/<w:start w:val="3"\/>/);
  });
});

describe("style gallery inside blocks", () => {
  for (const [wrapper, html, tag] of [
    ["list", "<ul><li><p>item</p></li></ul>", "<ul"],
    ["quote", "<blockquote><p>quoted</p></blockquote>", "<blockquote"],
  ] as const) {
    for (const style of ["title", "quote", "normal"] as const) {
      it(`${style} keeps the paragraph in its ${wrapper}`, () => {
        const e = make(html);
        e.commands.setTextSelection(3);
        e.commands.setDocumentStyle(style);
        expect(e.getHTML()).toContain(tag);
        expect(getDocumentStyle(e)).toBe(style);
      });
    }
  }

  it("turns a heading back into a paragraph", () => {
    const e = make("<h2>Head</h2>");
    e.commands.setDocumentStyle("title");
    expect(e.getHTML()).toBe('<p data-style="title">Head</p>');
  });
});

describe("word export details", () => {
  it("keeps links and subtle emphasis without a lossy warning", async () => {
    const e = make(
      '<p data-style="subtle-emphasis">quiet</p><p><a href="https://example.com">site</a></p>',
    );
    const { html, lossy } = await roundTrip(e);
    expect(lossy).toBe(false);
    expect(html).toContain('<p data-style="subtle-emphasis">quiet</p>');
    expect(html).toContain('href="https://example.com"');
  });

  it("restarts numbering for numbered lists in separate bulleted lists", async () => {
    const nested = "<ul><li><p>b</p><ol><li><p>n</p></li></ol></li></ul>";
    const xml = await documentXml(make(`${nested}<p>gap</p>${nested}`));
    const ids = [...xml.matchAll(/<w:ilvl w:val="1"\/><w:numId w:val="(\d+)"\/>/g)].map(
      (m) => m[1],
    );
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("continues numbering for a list nested in a numbered list", async () => {
    const xml = await documentXml(
      make("<ol><li><p>a</p><ol><li><p>a1</p></li></ol></li><li><p>b</p></li></ol>"),
    );
    const ids = new Set([...xml.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map((m) => m[1]));
    expect(ids.size).toBe(1);
  });

  it("exports text colors", async () => {
    const xml = await documentXml(make('<p><span style="color: #ff0000">red</span></p>'));
    expect(xml).toContain('<w:color w:val="ff0000"/>');
  });
});

describe("spacing on older documents", () => {
  it("clears line height kept on the text, with nothing selected", () => {
    const e = make('<p><span style="line-height: 3">old text</span></p>');
    e.commands.setTextSelection(2);
    expect(getBlockSpacing(e).lineSpacing).toBe("3");
    e.commands.setBlockSpacing({ lineSpacing: null });
    expect(e.getHTML()).not.toContain("line-height");
    expect(getBlockSpacing(e).lineSpacing).toBeNull();
  });
});
