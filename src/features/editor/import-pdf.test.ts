// @vitest-environment happy-dom
import { describe, expect, it } from "vite-plus/test";

import { layoutPdf, type PdfPage, type PdfRun } from "./import-pdf";

/** A line of text on a US Letter page, measured with a rough average glyph width. */
const run = (text: string, y: number, options: Partial<PdfRun> = {}): PdfRun => {
  const size = options.size ?? 11;
  return {
    text,
    x: 72,
    y,
    width: text.length * size * 0.5,
    size,
    bold: false,
    italic: false,
    eol: true,
    ...options,
  };
};

const page = (runs: PdfRun[]): PdfPage => ({ width: 612, height: 792, runs, images: [] });

describe("PDF layout", () => {
  it("joins wrapped lines into paragraphs and splits at wide gaps", () => {
    const html = layoutPdf([
      page([
        run("The first paragraph wraps", 700),
        run("onto a second line.", 686),
        run("A second paragraph.", 650),
      ]),
    ]);
    expect(html).toBe(
      "<p>The first paragraph wraps onto a second line.</p><p>A second paragraph.</p>",
    );
  });

  it("ends a paragraph at a line that stops well short of the margin", () => {
    const long = "A long line of body text that runs nearly the full column width.";
    const html = layoutPdf([
      page([
        run(long, 700),
        run(long, 686),
        run("Shorter setup", 672),
        run("Fewer support tickets", 658),
      ]),
    ]);
    expect(html).toBe(`<p>${long} ${long} Shorter setup</p><p>Fewer support tickets</p>`);
  });

  it("turns larger text into headings, ranked by size", () => {
    const html = layoutPdf([
      page([
        run("Report", 740, { size: 24 }),
        run("Background", 700, { size: 16 }),
        run("Body text that is long enough to set the body size.", 670),
        run("More body text.", 656),
      ]),
    ]);
    expect(html).toContain("<h1>Report</h1>");
    expect(html).toContain("<h2>Background</h2>");
  });

  it("rebuilds bullet and numbered lists", () => {
    const html = layoutPdf([
      page([
        run("Intro text for the list.", 720),
        run("• Apples", 690),
        run("• Pears", 676),
        run("1. First", 640),
        run("2. Second", 626),
      ]),
    ]);
    expect(html).toContain("<ul><li><p>Apples</p></li><li><p>Pears</p></li></ul>");
    expect(html).toContain("<ol><li><p>First</p></li><li><p>Second</p></li></ol>");
  });

  it("keeps bold and italic runs and rejoins hyphenated words", () => {
    const html = layoutPdf([
      page([
        run("Plain ", 700, { eol: false, width: 30 }),
        run("bold", 700, { x: 102, bold: true, eol: false, width: 22 }),
        run(" and a hyphen-", 700, { x: 124 }),
        run("ated word, then more plain text.", 686),
      ]),
    ]);
    expect(html).toBe(
      "<p>Plain <strong>bold</strong> and a hyphenated word, then more plain text.</p>",
    );
    // A gap-derived space before a styled run stays outside the bold.
    const spaced = layoutPdf([
      page([
        run("Plain", 700, { eol: false, width: 25 }),
        run("bold", 700, { x: 102, bold: true, eol: false, width: 22 }),
        run("tail text that keeps going for a while.", 700, { x: 130 }),
      ]),
    ]);
    expect(spaced).toBe(
      "<p>Plain <strong>bold</strong> tail text that keeps going for a while.</p>",
    );
  });

  it("drops page numbers and running headers", () => {
    const pages = [1, 2, 3].map((number) =>
      page([
        run("Quarterly report", 760),
        run(`Body of page ${number}.`, 700),
        run(String(number), 30),
      ]),
    );
    expect(layoutPdf(pages)).toBe(
      "<p>Body of page 1.</p><p>Body of page 2.</p><p>Body of page 3.</p>",
    );
  });

  it("centers text centered on the page", () => {
    const title = "Centered";
    const width = title.length * 11 * 0.5;
    const html = layoutPdf([
      page([
        run(title, 700, { x: (612 - width) / 2 }),
        run("Left aligned body text that runs across most of the page width.", 660),
      ]),
    ]);
    expect(html).toContain('<p style="text-align: center;">Centered</p>');
  });

  it("places images between paragraphs by their position", () => {
    const html = layoutPdf([
      {
        ...page([run("Above.", 700), run("Below.", 400)]),
        images: [{ src: "data:image/png;base64,AAAA", top: 650, width: 200 }],
      },
    ]);
    expect(html).toBe(
      '<p>Above.</p><img src="data:image/png;base64,AAAA" width="200"><p>Below.</p>',
    );
  });
});
