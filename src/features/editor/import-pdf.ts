import type { ImportedDocument } from "./import-docx";

/*
 * PDF import.
 *
 * A PDF has no paragraphs, only positioned runs of text and images. pdf.js reads those runs
 * (readPdf); layoutPdf then rebuilds lines, paragraphs, headings and lists from their positions
 * and sizes. The result is an approximation: the layout is reflowed, not kept.
 */

/** A run of text as placed on the page. Coordinates are PDF points with y growing upward. */
export interface PdfRun {
  text: string;
  x: number;
  /** Baseline. */
  y: number;
  width: number;
  size: number;
  bold: boolean;
  italic: boolean;
  /** The run ends a line in the source. */
  eol: boolean;
}

export interface PdfImage {
  src: string;
  /** Top edge, in the same space as PdfRun.y. */
  top: number;
  width: number;
}

export interface PdfPage {
  width: number;
  height: number;
  runs: PdfRun[];
  images: PdfImage[];
}

/** Thrown when a PDF has no selectable text, usually because it's a scan. */
export class PdfHasNoTextError extends Error {}
/** Thrown for a password-protected PDF. */
export class PdfIsLockedError extends Error {}

/** Reads a .pdf file into HTML the editor can load. */
export async function importPdf(file: File): Promise<ImportedDocument> {
  const pages = await readPdf(new Uint8Array(await file.arrayBuffer()));
  if (!pages.some((page) => page.runs.some((run) => run.text.trim()))) {
    throw new PdfHasNoTextError();
  }
  return { html: layoutPdf(pages), lossy: true };
}

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

/** Images smaller than this (in points) are rules, bullets or spacers, not pictures. */
const MIN_IMAGE_SIZE = 24;

async function readPdf(data: Uint8Array): Promise<PdfPage[]> {
  // Loaded on demand: pdf.js is large and only needed when a PDF is opened.
  // The Tauri webview is the system WebKit, which can be as old as Safari 16 (macOS 13). Only the
  // legacy build runs there, and only up to pdfjs-dist 5.4.x: later versions call
  // Promise.withResolvers and async-iterate streams, which that WebKit lacks, and every import
  // fails. Keep the version pinned and check in macOS WebKit before upgrading.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { default: workerSrc } = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const task = pdfjs.getDocument({ data });
  let pdf;
  try {
    pdf = await task.promise;
  } catch (error) {
    void task.destroy();
    if (error instanceof Error && error.name === "PasswordException") throw new PdfIsLockedError();
    throw error;
  }

  try {
    const pages: PdfPage[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      // The operator list loads the page's fonts and images, which the text pass reads.
      const operators = await page.getOperatorList();
      const text = await page.getTextContent();
      const [x0 = 0, y0 = 0, x1 = 612, y1 = 792] = page.view;

      const fontFlags = (fontName: string) => {
        try {
          const font = page.commonObjs.get(fontName) as {
            name?: string;
            bold?: boolean;
            black?: boolean;
            italic?: boolean;
          } | null;
          // The PostScript name carries the style ("ABCDEF+Helvetica-BoldOblique"); the flags
          // are often unset.
          const name = `${font?.name ?? ""} ${text.styles[fontName]?.fontFamily ?? ""}`;
          return {
            bold: Boolean(font?.bold || font?.black) || /bold|black|heavy|semibold/i.test(name),
            italic: Boolean(font?.italic) || /italic|oblique/i.test(name),
          };
        } catch {
          return { bold: false, italic: false };
        }
      };

      const runs: PdfRun[] = [];
      for (const item of text.items) {
        if (!("str" in item)) continue;
        const [a = 0, b = 0, , , e = 0, f = 0] = item.transform as number[];
        if (Math.abs(b) > Math.abs(a)) continue; // Rotated or vertical text.
        const size = Math.hypot(a, b) || item.height;
        if (!item.str && !item.hasEOL) continue;
        runs.push({
          text: item.str,
          x: e - x0,
          y: f - y0,
          width: item.width,
          size,
          ...fontFlags(item.fontName),
          eol: item.hasEOL,
        });
      }

      const images = await readImages(page, operators, pdfjs.OPS, y0);
      pages.push({ width: x1 - x0, height: y1 - y0, runs, images });
      page.cleanup();
    }
    return pages;
  } finally {
    void task.destroy();
  }
}

interface PdfImageData {
  width: number;
  height: number;
  bitmap?: ImageBitmap;
  data?: Uint8ClampedArray;
  kind?: number;
}

async function readImages(
  page: {
    objs: { get: (id: string) => unknown };
    commonObjs: { get: (id: string) => unknown };
  },
  operators: { fnArray: number[]; argsArray: unknown[] },
  OPS: Record<string, number>,
  y0: number,
): Promise<PdfImage[]> {
  const images: PdfImage[] = [];
  const stack: Matrix[] = [];
  let ctm: Matrix = IDENTITY;

  for (const [index, fn] of operators.fnArray.entries()) {
    const args = operators.argsArray[index] as unknown[] | null;
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? IDENTITY;
    else if (fn === OPS.transform && args) ctm = multiply(ctm, args as Matrix);
    else if (fn === OPS.paintFormXObjectBegin && args) {
      stack.push(ctm);
      if (Array.isArray(args[0])) ctm = multiply(ctm, args[0] as Matrix);
    } else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() ?? IDENTITY;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const ref = args?.[0];
      let image: PdfImageData | null = null;
      try {
        image = (
          typeof ref === "string"
            ? ref.startsWith("g_")
              ? page.commonObjs.get(ref)
              : page.objs.get(ref)
            : ref
        ) as PdfImageData | null;
      } catch {
        continue; // Not resolved: the image failed to decode.
      }
      // The image fills the unit square in the current transform.
      const width = Math.hypot(ctm[0], ctm[1]);
      const height = Math.hypot(ctm[2], ctm[3]);
      if (!image || width < MIN_IMAGE_SIZE || height < MIN_IMAGE_SIZE) continue;
      const src = await imageToDataUrl(image);
      if (!src) continue;
      const top = Math.max(ctm[5], ctm[5] + ctm[3], ctm[5] + ctm[1], ctm[5] + ctm[1] + ctm[3]);
      images.push({ src, top: top - y0, width: Math.round(width) });
    }
  }
  return images;
}

const RGB_24BPP = 2;
const RGBA_32BPP = 3;

async function imageToDataUrl(image: PdfImageData): Promise<string | null> {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) return null;

  if (image.bitmap) {
    context.drawImage(image.bitmap, 0, 0);
  } else if (image.data && (image.kind === RGBA_32BPP || image.kind === RGB_24BPP)) {
    const pixels = context.createImageData(image.width, image.height);
    if (image.kind === RGBA_32BPP) pixels.data.set(image.data.subarray(0, pixels.data.length));
    else {
      for (let src = 0, dst = 0; dst < pixels.data.length; src += 3, dst += 4) {
        pixels.data[dst] = image.data[src] ?? 0;
        pixels.data[dst + 1] = image.data[src + 1] ?? 0;
        pixels.data[dst + 2] = image.data[src + 2] ?? 0;
        pixels.data[dst + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
  } else {
    return null; // 1-bit masks and other formats aren't worth carrying over.
  }
  // PNG keeps transparency, which logos and diagrams often rely on.
  return canvas.toDataURL("image/png");
}

// ---------------------------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------------------------

interface Line {
  runs: PdfRun[];
  x: number;
  right: number;
  y: number;
  size: number;
  text: string;
}

type Block =
  | { kind: "text"; lines: Line[]; top: number }
  | { kind: "image"; image: PdfImage; top: number };

const BULLET = /^\s*[•●▪■◦○‣∙·\-–—*]\s+/;
const NUMBERED = /^\s*(?:\(?\d{1,3}[.)]|[a-z][.)]|[ivx]{1,4}[.)])\s+/i;
const PAGE_NUMBER = /^\s*(?:page\s+)?\d{1,4}(?:\s*(?:of|\/)\s*\d{1,4})?\s*$/i;

/** Rebuilds paragraphs, headings and lists from the positioned text of each page. */
export function layoutPdf(pages: PdfPage[]): string {
  const pageLines = pages.map((page) => toLines(page.runs));
  const repeated = repeatedMarginText(pages, pageLines);

  const blocks: Block[] = [];
  pages.forEach((page, index) => {
    const lines = (pageLines[index] ?? []).filter((line) => {
      const inMargin = line.y > page.height * 0.92 || line.y < page.height * 0.08;
      return !(inMargin && (PAGE_NUMBER.test(line.text) || repeated.has(line.text)));
    });
    const pageBlocks: Block[] = [
      ...toParagraphs(lines).map((group) => ({
        kind: "text" as const,
        lines: group,
        top: group[0]!.y + group[0]!.size,
      })),
      ...page.images.map((image) => ({ kind: "image" as const, image, top: image.top })),
    ];
    // Top of the page first; a paragraph and an image never interleave within themselves.
    pageBlocks.sort((a, b) => b.top - a.top);
    blocks.push(...pageBlocks);
  });

  const bodySize = mostCommonSize(blocks);
  const headingSizes = [
    ...new Set(
      blocks.flatMap((block) =>
        block.kind === "text" && isHeading(block.lines, bodySize)
          ? [Math.round(block.lines[0]!.size)]
          : [],
      ),
    ),
  ].sort((a, b) => b - a);
  const pageWidth = Math.max(...pages.map((page) => page.width), 1);

  const out = document.implementation.createHTMLDocument("");
  const body = out.body;
  let list = null as HTMLElement | null;

  for (const block of blocks) {
    if (block.kind === "image") {
      list = null;
      const image = out.createElement("img");
      image.src = block.image.src;
      image.width = Math.min(block.image.width, pageWidth);
      body.append(image);
      continue;
    }

    const first = block.lines[0]!;
    const bullet = BULLET.exec(first.text);
    const numbered = bullet ? null : NUMBERED.exec(first.text);

    if (bullet || numbered) {
      const tag = bullet ? "UL" : "OL";
      if (list?.tagName !== tag) {
        list = out.createElement(tag.toLowerCase());
        body.append(list);
      }
      const item = out.createElement("li");
      const paragraph = out.createElement("p");
      appendLines(out, paragraph, block.lines, (bullet ?? numbered)![0].length);
      item.append(paragraph);
      list.append(item);
      continue;
    }
    list = null;

    let element: HTMLElement;
    if (isHeading(block.lines, bodySize)) {
      const level = Math.min(headingSizes.indexOf(Math.round(first.size)) + 1, 3);
      element = out.createElement(`h${Math.max(level, 1)}`);
      appendLines(out, element, block.lines, 0, true);
    } else {
      element = out.createElement("p");
      appendLines(out, element, block.lines, 0);
    }
    if (isCentered(block.lines, pageWidth)) element.style.textAlign = "center";
    body.append(element);
  }

  return body.innerHTML;
}

/** Groups runs into lines by baseline, in reading order. */
function toLines(runs: PdfRun[]): Line[] {
  const lines: Line[] = [];
  let current: PdfRun[] = [];

  const flush = () => {
    const visible = current.filter((run) => run.text.trim());
    if (visible.length) {
      visible.sort((a, b) => a.x - b.x);
      const size = Math.max(...visible.map((run) => run.size));
      const last = visible[visible.length - 1]!;
      lines.push({
        runs: visible,
        x: visible[0]!.x,
        right: last.x + last.width,
        y: Math.min(...visible.map((run) => run.y)),
        size,
        text: joinRuns(visible),
      });
    }
    current = [];
  };

  for (const run of runs) {
    const previous = current[current.length - 1];
    if (previous && Math.abs(previous.y - run.y) > Math.max(previous.size, run.size) * 0.5) {
      flush();
    }
    current.push(run);
    if (run.eol) flush();
  }
  flush();
  return lines;
}

/** True when a gap between two runs on a line is wide enough to be a space. */
function needsSpace(previous: PdfRun, next: PdfRun) {
  if (/\s$/.test(previous.text) || /^\s/.test(next.text)) return false;
  return next.x - (previous.x + previous.width) > Math.min(previous.size, next.size) * 0.15;
}

function joinRuns(runs: PdfRun[]) {
  return runs.reduce(
    (text, run, index) =>
      text + (index > 0 && needsSpace(runs[index - 1]!, run) ? " " : "") + run.text,
    "",
  );
}

/** Splits lines into paragraphs at wide gaps, size changes, indents and list markers. */
function toParagraphs(lines: Line[]): Line[][] {
  const gaps = lines
    .slice(1)
    .map((line, index) => lines[index]!.y - line.y)
    .filter((gap) => gap > 0)
    .sort((a, b) => a - b);
  const typicalGap = gaps[Math.floor(gaps.length / 3)] ?? 0;
  // The column's right edge: most full lines of body text reach it.
  const rights = lines.map((line) => line.right).sort((a, b) => a - b);
  const rightEdge = rights[Math.floor(rights.length * 0.9)] ?? 0;
  const leftEdge = Math.min(...lines.map((line) => line.x));
  const columnWidth = rightEdge - leftEdge;

  const paragraphs: Line[][] = [];
  let current: Line[] = [];
  for (const line of lines) {
    const previous = current[current.length - 1];
    const gap = previous ? previous.y - line.y : 0;
    const breaks =
      !previous ||
      gap <= 0 ||
      // Line spacing is usually 1–1.5× the font size; a lone wide gap isn't "typical".
      gap > Math.min(Math.max(typicalGap, previous.size), previous.size * 1.6) * 1.35 ||
      Math.abs(previous.size - line.size) > 0.5 ||
      BULLET.test(line.text) ||
      NUMBERED.test(line.text) ||
      // A line that stops well short of the right edge ends its paragraph (or list item whose
      // marker is drawn as a shape, not text).
      (columnWidth > 0 &&
        previous.right < rightEdge - columnWidth * 0.2 &&
        !previous.text.endsWith("-")) ||
      // A first-line indent or a change of margin (a list item's wrapped lines indent instead).
      (Math.abs(line.x - previous.x) > line.size * 0.8 && !isListLine(current[0]!)) ||
      // A list item's wrapped lines sit right of its marker; a line back at the margin ends it.
      (isListLine(current[0]!) && line.x <= current[0]!.x + 1);
    if (breaks && current.length) {
      paragraphs.push(current);
      current = [];
    }
    current.push(line);
  }
  if (current.length) paragraphs.push(current);
  return paragraphs;
}

const isListLine = (line: Line) => BULLET.test(line.text) || NUMBERED.test(line.text);

function mostCommonSize(blocks: Block[]) {
  const weight = new Map<number, number>();
  for (const block of blocks) {
    if (block.kind !== "text") continue;
    for (const line of block.lines) {
      const size = Math.round(line.size);
      weight.set(size, (weight.get(size) ?? 0) + line.text.length);
    }
  }
  return [...weight].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12;
}

/** Larger than body text, or short and all bold, and not ending like a sentence. */
function isHeading(lines: Line[], bodySize: number) {
  if (lines.length > 3) return false;
  const text = lines.map((line) => line.text).join(" ");
  if (text.length > 160 || BULLET.test(text)) return false;
  const size = lines[0]!.size;
  if (size >= bodySize * 1.15) return true;
  const allBold = lines.every((line) => line.runs.every((run) => run.bold));
  return allBold && lines.length === 1 && text.length < 80 && !/[.,;:]$/.test(text.trim());
}

function isCentered(lines: Line[], pageWidth: number) {
  return lines.every((line) => {
    const center = (line.x + line.right) / 2;
    const width = line.right - line.x;
    return Math.abs(center - pageWidth / 2) < pageWidth * 0.03 && width < pageWidth * 0.6;
  });
}

/**
 * Text that appears at the top or bottom of most pages: running headers and footers, which
 * shouldn't be repeated through the body once the pages are joined.
 */
function repeatedMarginText(pages: PdfPage[], pageLines: Line[][]) {
  const repeated = new Set<string>();
  if (pages.length < 3) return repeated;
  const counts = new Map<string, number>();
  pages.forEach((page, index) => {
    const seen = new Set(
      (pageLines[index] ?? [])
        .filter((line) => line.y > page.height * 0.92 || line.y < page.height * 0.08)
        .map((line) => line.text),
    );
    for (const text of seen) counts.set(text, (counts.get(text) ?? 0) + 1);
  });
  for (const [text, count] of counts) if (count >= pages.length / 2) repeated.add(text);
  return repeated;
}

/**
 * Appends a paragraph's lines as text with bold and italic, joining wrapped lines with a space
 * and rejoining words hyphenated across a line break.
 */
function appendLines(
  out: Document,
  parent: HTMLElement,
  lines: Line[],
  skipChars: number,
  plain = false,
) {
  let skip = skipChars;
  let pending = "";
  let style = { bold: false, italic: false };

  const flush = () => {
    if (!pending) return;
    let node: Node = out.createTextNode(pending);
    if (!plain && style.italic) {
      const em = out.createElement("em");
      em.append(node);
      node = em;
    }
    if (!plain && style.bold) {
      const strong = out.createElement("strong");
      strong.append(node);
      node = strong;
    }
    parent.append(node);
    pending = "";
  };

  lines.forEach((line, lineIndex) => {
    if (lineIndex > 0) {
      if (/[A-Za-z]-$/.test(pending) && /^[a-z]/.test(line.text)) pending = pending.slice(0, -1);
      else if (!/\s$/.test(pending)) pending += " ";
    }
    line.runs.forEach((run, runIndex) => {
      let text = run.text;
      if (runIndex > 0 && needsSpace(line.runs[runIndex - 1]!, run)) text = ` ${text}`;
      if (skip > 0) {
        const cut = Math.min(skip, text.length);
        skip -= cut;
        text = text.slice(cut);
        if (!text) return;
      }
      if (run.bold !== style.bold || run.italic !== style.italic) {
        // Spaces between differently styled runs stay unstyled.
        const leading = /^\s*/.exec(text)?.[0] ?? "";
        pending += leading;
        text = text.slice(leading.length);
        const trailing = /\s*$/.exec(pending)?.[0] ?? "";
        pending = pending.slice(0, pending.length - trailing.length);
        flush();
        pending = trailing;
        if (pending) {
          style = { bold: false, italic: false };
          flush();
        }
        style = { bold: run.bold, italic: run.italic };
      }
      pending += text;
    });
  });
  pending = pending.trimEnd();
  flush();
}
