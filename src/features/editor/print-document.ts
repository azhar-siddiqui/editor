/**
 * Prints the document like a word processor: only the page content, at the real page size and
 * margins, paginated by the print engine. Saving as PDF goes through the same system dialog
 * ("Save as PDF" on macOS, "Microsoft Print to PDF" on Windows, "Save as PDF" in browsers).
 *
 * The app hides itself in print (editor.css) and shows a print-only copy of the document that
 * is filled here right before printing. On macOS, Tauri swaps `window.print` for its native
 * print sheet (needs the `core:webview:allow-print` capability); it returns a promise there.
 */

import { hexColor } from "./css-color";
import {
  MARGIN_ALIGNMENTS,
  type Orientation,
  type PageBorderId,
  type PageNumberStyleId,
} from "./document-presets";
import { fitTableElement } from "./fit-table-view";
import { tokenMarks, type MarginBands, type MarginToken } from "./header-footer";
import { pageBackgroundImage } from "./page-background-shapes";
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
  /** Design › Page background; "" for no watermark. */
  watermark: string;
  pageBorder: PageBorderId;
  /** Insert › Header & footer for each kind of page; null where a band is empty. */
  margins: MarginBands;
  /** Distance from the page edge to the header and the footer, in CSS pixels. */
  headerOffset: number;
  footerOffset: number;
  /** Odd and even pages differ. */
  oddEven: boolean;
  pageNumberStyle: PageNumberStyleId;
  pageNumberStart: number;
  /** The text each page number field in the document shows on screen, in document order. */
  fieldLabels: string[];
}

/** A CSS `content` value for the tokens, with the page counters for page numbers. */
function cssContent(tokens: MarginToken[], style: PageNumberStyleId) {
  if (tokens.length === 0) return "none";
  const quoted = (text: string) => `"${text.replace(/[\\"]/g, "\\$&").replace(/[\n\r]/g, " ")}"`;
  return tokens
    .map((token) => {
      if (typeof token === "string") return quoted(token);
      if ("text" in token) return quoted(token.text);
      return token.field === "page" ? `counter(page, ${style})` : "counter(pages)";
    })
    .join(" ");
}

/** A token's formatting as CSS declarations, by property. */
function tokenCss(token: MarginToken) {
  const css = new Map<string, string>();
  const add = (property: string, value: unknown) => {
    // Pasted values must not end the declaration.
    if ((typeof value === "string" && value && !/[;{}]/.test(value)) || typeof value === "number")
      css.set(property, String(value));
  };
  const lines: string[] = [];
  for (const { type, attrs = {} } of tokenMarks(token)) {
    if (type === "bold") add("font-weight", 700);
    else if (type === "italic") add("font-style", "italic");
    else if (type === "underline") lines.push("underline");
    else if (type === "strike") lines.push("line-through");
    else if (type === "code") add("font-family", "ui-monospace, monospace");
    else if (type === "textStyle") {
      add("font-family", attrs.fontFamily);
      add("font-size", attrs.fontSize);
      add("color", attrs.color);
      if (!css.has("font-weight")) add("font-weight", attrs.fontWeight);
    }
  }
  add("text-decoration", lines.sort().join(" "));
  return css;
}

/**
 * The style of a margin box. The box holds one piece of text, so CSS can't format parts of it:
 * it gets the formatting all of its text has.
 */
function boxCss(tokens: MarginToken[]) {
  const [first, ...rest] = tokens.map(tokenCss);
  const shared = [...(first ?? [])].filter(([property, value]) =>
    rest.every((css) => css.get(property) === value),
  );
  // The default look is a little faded; text with its own color prints in that color.
  const css = new Map([["font-size", "8pt"], ["opacity", "0.7"], ...shared]);
  if (css.has("color")) css.delete("opacity");
  return [...css].map(([property, value]) => `${property}: ${value};`).join(" ");
}

/**
 * The header and footer as @page margin boxes, which repeat on every printed page and count the
 * pages. Every box is set, empty ones to none, so the :first and :left rules fully replace the
 * base rule's. Engines without margin box support (WebKit) print the page without them.
 */
function marginBoxes({ header, footer }: MarginBands["odd"], setup: PrintSetup) {
  return (["top", "bottom"] as const)
    .flatMap((edge) => {
      const line = edge === "top" ? header : footer;
      const offset = edge === "top" ? setup.headerOffset : setup.footerOffset;
      return MARGIN_ALIGNMENTS.map(
        (align) =>
          `@${edge}-${align} { content: ${cssContent(line?.[align] ?? [], setup.pageNumberStyle)}; vertical-align: ${edge}; padding-${edge}: ${offset}px; ${boxCss(line?.[align] ?? [])} }`,
      );
    })
    .join(" ");
}

/** Whether @page can draw the page background: engines with margin boxes, so not WebKit. */
const DRAWS_PAGE_BACKGROUND = "CSSMarginRule" in window;

/** The watermark and border for a sheet of this size, or null without either. */
function backgroundImage(setup: PrintSetup, { width, height }: { width: number; height: number }) {
  return pageBackgroundImage(
    { width, height, watermark: setup.watermark, border: setup.pageBorder },
    {
      watermark: `#${hexColor("var(--muted-foreground)")}`,
      border: `#${hexColor("var(--card-foreground)")}`,
    },
  );
}

/**
 * The page background in a named page's rule. Page content is clipped to the text area, so the
 * watermark and border hang from the top left corner's margin box, which may cover the sheet.
 */
function pageBackgroundRules(setup: PrintSetup, orientation: Orientation) {
  const color = setup.variables["--doc-page-color"];
  const image = backgroundImage(setup, setup.sizes[orientation]);
  return [
    color ? `background-color: #${hexColor(color)};` : "",
    image
      ? `@top-left-corner { content: ${image}; z-index: -1; text-align: left; vertical-align: top; line-height: 0; white-space: nowrap; }`
      : "",
  ].join(" ");
}

/**
 * WebKit has no margin boxes or page backgrounds. It prints the document as one long strip cut
 * into sheets, so there the background goes on <html> and repeats with every sheet.
 */
function stripBackground(setup: PrintSetup) {
  const image = backgroundImage(setup, setup);
  return [
    setup.variables["--doc-page-color"],
    // WebKit lays the strip out at its own scale; its width is always one sheet's.
    image && `${image} 0 0 / 100% auto repeat-y`,
  ]
    .filter(Boolean)
    .join(" ");
}

function pageRules(setup: PrintSetup) {
  const { margins } = setup;
  const size = `size: ${setup.width}px ${setup.height}px; margin: ${setup.marginTop}px ${setup.marginRight}px ${setup.marginBottom}px ${setup.marginLeft}px;`;
  // The first page is a right-hand (odd) page; :left pages are the even ones.
  return [
    `@page { ${size} ${marginBoxes(margins.odd, setup)} }`,
    setup.oddEven ? `@page :left { ${marginBoxes(margins.even, setup)} }` : "",
    // counter-set (not counter-reset, which Chrome restarts on the next page) numbers the
    // first page from the start number.
    `@page :first { counter-set: page ${setup.pageNumberStart}; ${marginBoxes(margins.first, setup)} }`,
    // Named pages for sections (Layout › Orientation): each block asks for its section's.
    ...(["portrait", "landscape"] as const).map(
      (orientation) =>
        `@page doc-${orientation} { size: ${setup.sizes[orientation].width}px ${setup.sizes[orientation].height}px; ${pageBackgroundRules(setup, orientation)} }`,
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
  // Tables fit the page width, as on screen.
  for (const table of content.querySelectorAll("table")) fitTableElement(table);
  // Page number fields print the number they show on screen, where the pages match.
  for (const [index, field] of content.querySelectorAll(PAGE_NUMBER_FIELD_SELECTOR).entries())
    field.textContent = setup.fieldLabels[index] ?? "";
  assignSectionPages(content, setup.orientation);

  root.replaceChildren(page, content);
  for (const [name, value] of Object.entries(setup.variables)) root.style.setProperty(name, value);
  const background = DRAWS_PAGE_BACKGROUND ? "" : stripBackground(setup);
  if (background) document.documentElement.style.setProperty("--doc-print-background", background);
  else document.documentElement.style.removeProperty("--doc-print-background");
}

/** Kept so WebKit doesn't drop the loaded image before it prints. */
let stripImage: HTMLImageElement | null = null;

/** WebKit prints without waiting for images that only the printout uses, so load it first. */
async function loadStripImage(setup: PrintSetup) {
  const image = DRAWS_PAGE_BACKGROUND ? null : backgroundImage(setup, setup);
  stripImage = image ? new Image() : null;
  if (!image || !stripImage) return;
  stripImage.src = image.slice('url("'.length, -'")'.length);
  // Print without the background rather than not at all.
  await stripImage.decode().catch(() => undefined);
}

/** Opens the system print dialog for the document. */
export async function printDocument(setup: PrintSetup) {
  preparePrint(setup);
  await loadStripImage(setup);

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
