import { strFromU8, unzipSync } from "fflate";
import mammoth from "mammoth";

/**
 * Word styles mapped onto the editor's styles. mammoth can only add classes, so the paragraph
 * styles come out as classes and are turned into the editor's `data-style` below.
 */
const STYLE_MAP = [
  "p[style-name='Title'] => p.title:fresh",
  "p[style-name='Subtitle'] => p.subtitle:fresh",
  "p[style-name='Quote'] => p.quote:fresh",
  "p[style-name='Intense Quote'] => p.intense-quote:fresh",
  "p[style-name='Caption'] => p.caption:fresh",
  "p[style-name='Intense Emphasis'] => p.intense-emphasis:fresh",
  "p[style-name='No Spacing'] => p.no-spacing:fresh",
  "p[style-name='Heading 4'] => h4:fresh",
  "p[style-name='Heading 5'] => h5:fresh",
  "p[style-name='Heading 6'] => h6:fresh",
  "p[style-name='Subtle Emphasis'] => p.subtle-emphasis:fresh",
  "r[style-name='Subtle Emphasis'] => em",
  // Links are already links; the run style only colors them, so drop it without a warning.
  "r[style-name='Hyperlink'] =>",
  "br[type='page'] => div.page-break:fresh",
  "u => u",
  "strike => s",
];

const BLOCK_STYLES = [
  "title",
  "subtitle",
  "quote",
  "intense-quote",
  "caption",
  "no-spacing",
  "subtle-emphasis",
  "intense-emphasis",
];

export interface ImportedDocument {
  html: string;
  /** True when parts of the file (fonts, colors, layout) couldn't be carried over. */
  lossy: boolean;
}

/** Reads a .docx file into HTML the editor can load. */
export async function importDocx(file: File): Promise<ImportedDocument> {
  const arrayBuffer = await file.arrayBuffer();
  const runs = readRunFormatting(arrayBuffer);
  const result = await mammoth.convertToHtml(
    { arrayBuffer },
    { styleMap: STYLE_MAP, transformDocument: (document) => markFormatting(document, runs) },
  );

  const page = new DOMParser().parseFromString(applyMarkers(result.value), "text/html");
  for (const paragraph of page.body.querySelectorAll("p[class]")) {
    const style = BLOCK_STYLES.find((name) => paragraph.classList.contains(name));
    if (style) paragraph.setAttribute("data-style", style);
    paragraph.removeAttribute("class");
  }
  for (const pageBreak of page.body.querySelectorAll("div.page-break")) {
    pageBreak.removeAttribute("class");
    pageBreak.setAttribute("data-type", "page-break");
  }
  restoreChecklists(page);

  return {
    html: page.body.innerHTML,
    lossy: result.messages.some((message) => message.type === "warning"),
  };
}

const CHECKBOX = /^\s*([☐☑☒])\s*/;

/**
 * Word has no checklist, so exports write each item as "☐ text" / "☒ text". Turn runs of such
 * paragraphs back into the editor's checklist.
 */
function restoreChecklists(page: Document) {
  let list: HTMLUListElement | null = null;
  for (const paragraph of page.body.querySelectorAll(":scope > p")) {
    const first = paragraph.firstChild;
    const match = first?.textContent ? CHECKBOX.exec(first.textContent) : null;
    if (!first || !match) {
      list = null;
      continue;
    }
    first.textContent = first.textContent?.slice(match[0].length) ?? "";

    if (!list || paragraph.previousElementSibling !== list) {
      list = page.createElement("ul");
      list.setAttribute("data-type", "taskList");
      paragraph.before(list);
    }
    const item = page.createElement("li");
    item.setAttribute("data-type", "taskItem");
    item.setAttribute("data-checked", String(match[1] !== "☐"));
    item.append(paragraph);
    list.append(item);
  }
}

/*
 * Alignment, text color and highlight.
 *
 * mammoth reads paragraph alignment but drops text color and shading, and its HTML has no way
 * to carry any of them. So: colors are read straight from word/document.xml, matched to
 * mammoth's runs in document order, and all three are passed through mammoth as invisible
 * marker characters that applyMarkers turns into inline styles the editor understands.
 */

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const RUN_START = "\uE000";
const RUN_OPEN_END = "\uE001";
const RUN_END = "\uE002";
const ALIGN_START = "\uE003";
const ALIGN_END = "\uE004";

/** Word's named highlighter colors (w:highlight). */
const WORD_HIGHLIGHTS: Record<string, string> = {
  yellow: "FFFF00",
  green: "00FF00",
  cyan: "00FFFF",
  magenta: "FF00FF",
  blue: "0000FF",
  red: "FF0000",
  darkBlue: "000080",
  darkCyan: "008080",
  darkGreen: "008000",
  darkMagenta: "800080",
  darkRed: "800000",
  darkYellow: "808000",
  darkGray: "808080",
  lightGray: "C0C0C0",
  black: "000000",
  white: "FFFFFF",
};

const ALIGNMENTS: Record<string, string> = {
  center: "center",
  right: "right",
  end: "right",
  both: "justify",
  distribute: "justify",
};

interface RunFormatting {
  text: string;
  color: string | null;
  highlight: string | null;
}

const isHex = (value: string | null | undefined): value is string =>
  !!value && /^[0-9a-f]{6}$/i.test(value);

/**
 * Near-black text is Word's way of saying "automatic". Keeping it would hide the text on the
 * dark theme's page, so it is left to the theme.
 */
function isAutomaticText(hex: string) {
  const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0) < 0.15;
}

/** Text color and highlight of every run in the document body, in order. */
function readRunFormatting(file: ArrayBuffer): RunFormatting[] {
  let xml: string;
  try {
    const entry = unzipSync(new Uint8Array(file), {
      filter: (f) => f.name === "word/document.xml",
    })["word/document.xml"];
    if (!entry) return [];
    xml = strFromU8(entry);
  } catch {
    return [];
  }

  const document = new DOMParser().parseFromString(xml, "application/xml");
  const child = (parent: Element | undefined, name: string) =>
    parent
      ? [...parent.children].find((c) => c.namespaceURI === W && c.localName === name)
      : undefined;
  const value = (element: Element | undefined, name = "val") =>
    element?.getAttributeNS(W, name) ?? null;

  return [...document.getElementsByTagNameNS(W, "r")].map((run) => {
    const properties = child(run, "rPr");
    const color = value(child(properties, "color"));
    const fill = value(child(properties, "shd"), "fill");
    const named = value(child(properties, "highlight"));
    const highlight = (named && WORD_HIGHLIGHTS[named]) ?? (isHex(fill) ? fill : null);
    return {
      text: [...run.getElementsByTagNameNS(W, "t")].map((t) => t.textContent ?? "").join(""),
      color: isHex(color) && !isAutomaticText(color) ? color : null,
      highlight: highlight && highlight.toUpperCase() !== "FFFFFF" ? highlight : null,
    };
  });
}

/** mammoth's document tree, loosely typed: only the fields used here. */
interface MammothElement {
  type: string;
  value?: string;
  alignment?: string | null;
  children?: MammothElement[];
}

const textOf = (run: MammothElement) =>
  (run.children ?? []).map((c) => (c.type === "text" ? (c.value ?? "") : "")).join("");

/** Adds the marker characters to mammoth's tree before it is turned into HTML. */
function markFormatting<T>(document: T, runs: RunFormatting[]): T {
  let next = 0;

  const formattingFor = (text: string) => {
    if (!text) return null;
    // Runs mammoth leaves out (deleted text, fields) are skipped by matching the text.
    for (let i = next; i < Math.min(runs.length, next + 50); i++) {
      if (runs[i]?.text === text) {
        next = i + 1;
        return runs[i] ?? null;
      }
    }
    return null;
  };

  const visit = (element: MammothElement) => {
    if (element.type === "paragraph") {
      const align = ALIGNMENTS[element.alignment ?? ""];
      const hasText = JSON.stringify(element.children ?? []).includes('"type":"text"');
      if (align && hasText) {
        element.children = [
          { type: "text", value: `${ALIGN_START}${align}${ALIGN_END}` },
          ...(element.children ?? []),
        ];
      }
    }
    if (element.type === "run") {
      const format = formattingFor(textOf(element));
      if (format && (format.color || format.highlight)) {
        const code = `${format.color ?? ""},${format.highlight ?? ""}`;
        element.children = [
          { type: "text", value: `${RUN_START}${code}${RUN_OPEN_END}` },
          ...(element.children ?? []),
          { type: "text", value: `${RUN_END}${code}${RUN_OPEN_END}` },
        ];
      }
      return;
    }
    for (const child of element.children ?? []) visit(child);
  };

  visit(document as MammothElement);
  return document;
}

/** Turns the marker characters in mammoth's HTML into styles the editor reads. */
function applyMarkers(html: string) {
  return html
    .replace(
      new RegExp(`<(p|h[1-6]|li)((?:\\s[^>]*)?)>${ALIGN_START}(\\w+)${ALIGN_END}`, "g"),
      (_, tag: string, attributes: string, align: string) =>
        `<${tag}${attributes} style="text-align: ${align}">`,
    )
    .replace(
      new RegExp(`${RUN_START}([^${RUN_OPEN_END}]*)${RUN_OPEN_END}`, "g"),
      (_, code: string) => {
        const [color, highlight] = code.split(",");
        return (
          (highlight
            ? `<mark data-color="#${highlight}" style="background-color: #${highlight}">`
            : "") + (color ? `<span style="color: #${color}">` : "")
        );
      },
    )
    .replace(
      new RegExp(`${RUN_END}([^${RUN_OPEN_END}]*)${RUN_OPEN_END}`, "g"),
      (_, code: string) => {
        const [color, highlight] = code.split(",");
        return (color ? "</span>" : "") + (highlight ? "</mark>" : "");
      },
    )
    .replace(new RegExp(`[${ALIGN_START}${ALIGN_END}]`, "g"), "");
}
