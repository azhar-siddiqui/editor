/**
 * Prints the document like a word processor: only the page content, at the real page size and
 * margins, paginated by the print engine. Saving as PDF goes through the same system dialog
 * ("Save as PDF" on macOS, "Microsoft Print to PDF" on Windows, "Save as PDF" in browsers).
 *
 * The app hides itself in print (editor.css) and shows a print-only copy of the document that
 * is filled here right before printing. On macOS, Tauri swaps `window.print` for its native
 * print sheet (needs the `core:webview:allow-print` capability); it returns a promise there.
 */

import { MARGIN_ALIGNMENTS, type Orientation, type PageNumberStyleId } from "./document-presets";
import type { MarginBands, MarginToken } from "./header-footer";
import { PAGE_NUMBER_FIELD_SELECTOR } from "./page-layout";

const ROOT_ID = "doc-print-root";

export interface PrintSetup {
  /** The document's HTML, from `editor.getHTML()`. */
  html: string;
  /** Suggested file name for "Save as PDF". */
  title: string;
  /** Page size and margins in CSS pixels: `width` and `height` for the first section. */
  width: number;
  height: number;
  /** The first section's orientation, and the page size in each orientation. */
  orientation: Orientation;
  sizes: Record<Orientation, { width: number; height: number }>;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  /** Design tab variables: --doc-heading-color, --doc-body-font, … */
  variables: Record<string, string>;
  /** Insert › Header & footer for each kind of page; null where a band is empty. */
  margins: MarginBands;
  /** Odd and even pages differ ("Outside" page numbers). */
  oddEven: boolean;
  pageNumberStyle: PageNumberStyleId;
  pageNumberStart: number;
  /** The text each page number field in the document shows on screen, in document order. */
  fieldLabels: string[];
}

/** A CSS `content` value for the tokens, with the page counters for page numbers. */
function cssContent(tokens: MarginToken[], style: PageNumberStyleId) {
  if (tokens.length === 0) return "none";
  return tokens
    .map((token) => {
      if (typeof token === "string")
        return `"${token.replace(/[\\"]/g, "\\$&").replace(/[\n\r]/g, " ")}"`;
      return token.field === "page" ? `counter(page, ${style})` : "counter(pages)";
    })
    .join(" ");
}

/**
 * The header and footer as @page margin boxes, which repeat on every printed page and count the
 * pages. Every box is set, empty ones to none, so the :first and :left rules fully replace the
 * base rule's. Engines without margin box support (WebKit) print the page without them.
 */
function marginBoxes({ header, footer }: MarginBands["odd"], style: PageNumberStyleId) {
  return (["top", "bottom"] as const)
    .flatMap((edge) => {
      const line = edge === "top" ? header : footer;
      return MARGIN_ALIGNMENTS.map(
        (align) =>
          `@${edge}-${align} { content: ${cssContent(line?.[align] ?? [], style)}; font-size: 8pt; opacity: 0.7; }`,
      );
    })
    .join(" ");
}

function pageRules(setup: PrintSetup) {
  const { margins, pageNumberStyle: style } = setup;
  const size = `size: ${setup.width}px ${setup.height}px; margin: ${setup.marginTop}px ${setup.marginRight}px ${setup.marginBottom}px ${setup.marginLeft}px;`;
  // The first page is a right-hand (odd) page; :left pages are the even ones.
  return [
    `@page { ${size} ${marginBoxes(margins.odd, style)} }`,
    setup.oddEven ? `@page :left { ${marginBoxes(margins.even, style)} }` : "",
    // counter-set (not counter-reset, which Chrome restarts on the next page) numbers the
    // first page from the start number.
    `@page :first { counter-set: page ${setup.pageNumberStart}; ${marginBoxes(margins.first, style)} }`,
    // Named pages for sections (Layout › Orientation): each block asks for its section's.
    ...(["portrait", "landscape"] as const).map(
      (orientation) =>
        `@page doc-${orientation} { size: ${setup.sizes[orientation].width}px ${setup.sizes[orientation].height}px; }`,
    ),
  ].join("\n");
}

/** Puts each top-level block on its section's named page, so orientation changes print. */
function assignSectionPages(content: HTMLElement, first: Orientation) {
  let orientation = first;
  for (const block of content.children) {
    if (block.matches('[data-type="section-break"]'))
      orientation =
        block.getAttribute("data-orientation") === "portrait" ? "portrait" : "landscape";
    (block as HTMLElement).style.setProperty("page", `doc-${orientation}`);
  }
}

function printRoot() {
  let root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement("div");
    root.id = ROOT_ID;
    root.setAttribute("aria-hidden", "true");
    document.body.append(root);
  }
  return root;
}

/** Puts the current document into the print-only copy. Safe to call repeatedly. */
export function preparePrint(setup: PrintSetup) {
  const root = printRoot();

  const page = document.createElement("style");
  page.textContent = pageRules(setup);

  const content = document.createElement("div");
  content.className = "doc-content";
  // The HTML comes from the editor's own schema, so it holds only the nodes the editor allows.
  content.innerHTML = setup.html;
  // Page number fields print the number they show on screen, where the pages match.
  for (const [index, field] of content.querySelectorAll(PAGE_NUMBER_FIELD_SELECTOR).entries())
    field.textContent = setup.fieldLabels[index] ?? "";
  assignSectionPages(content, setup.orientation);

  root.replaceChildren(page, content);
  for (const [name, value] of Object.entries(setup.variables)) root.style.setProperty(name, value);
  // The page color goes on <html>, whose background fills the whole sheet (editor.css).
  const pageColor = setup.variables["--doc-page-color"];
  if (pageColor) document.documentElement.style.setProperty("--doc-print-page-color", pageColor);
  else document.documentElement.style.removeProperty("--doc-print-page-color");
}

/** Opens the system print dialog for the document. */
export async function printDocument(setup: PrintSetup) {
  preparePrint(setup);

  // The browser and macOS use the page title as the PDF's file name.
  // Tauri's native print sheet may not fire afterprint, so also restore once print() returns.
  const previousTitle = document.title;
  document.title = setup.title;
  const restoreTitle = () => (document.title = previousTitle);
  window.addEventListener("afterprint", restoreTitle, { once: true });

  try {
    const result: unknown = window.print();
    if (result instanceof Promise) await result;
  } finally {
    window.removeEventListener("afterprint", restoreTitle);
    restoreTitle();
  }
}
