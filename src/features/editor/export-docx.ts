import type { JSONContent } from "@tiptap/core";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  HeightRule,
  NumberFormat,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Tab,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  WidthType,
  type IParagraphOptions,
  type IRunOptions,
  type ParagraphChild,
} from "docx";

import {
  BULLET_FORMATS,
  FONT_WEIGHT_NAMES,
  MARGIN_ALIGNMENTS,
  NUMBERING_FORMATS,
  type BulletId,
  type NumberingId,
  type PageNumberFormatId,
  type PageNumberStyleId,
} from "./document-presets";
import { columnShares, type ColumnWidth } from "./fit-table-view";
import {
  pageNumberTokens,
  tokenMarks,
  type MarginBands,
  type MarginLine,
  type MarginToken,
} from "./header-footer";

/**
 * Converts the editor's document to a Word file. Covers everything the editor can make: styles,
 * marks, colors, fonts, lists, checklists, tables, images, quotes, code, dividers, alignment,
 * indents, line spacing, the page setup, and the header and footer.
 */

export interface DocxSetup {
  doc: JSONContent;
  title: string;
  /** Page size and margins in CSS pixels; orientation-aware like usePageGeometry. */
  width: number;
  height: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  landscape: boolean;
  headingColor: string;
  headingFont: string;
  bodyFont: string;
  /** Space between paragraphs, in em (from the Design tab). */
  paragraphSpacingEm: number;
  /** Properties panel › Colors; left out or null for none. The accent colors links. */
  pageColor?: string | null;
  textColor?: string | null;
  accentColor?: string | null;
  /** Insert › Header & footer and page numbers; left out for none. */
  headerFooter?: {
    margins: MarginBands;
    /** Distance from the page edge to the header and the footer, in CSS pixels. */
    headerOffset: number;
    footerOffset: number;
    /** Odd and even pages differ. */
    oddEven: boolean;
    /** The first page has its own header and footer. */
    differentFirst: boolean;
    pageNumberStyle: PageNumberStyleId;
    pageNumberStart: number;
  };
}

/** 1 CSS px = 15 twips (1/20 pt, 96 px per inch). */
const twips = (px: number) => Math.round(px * 15);
/** CSS px → Word half-points. */
const halfPoints = (px: number) => Math.round(px * 1.5);

const BODY_SIZE_PX = 16;
const INDENT_PX = 40;
/** One Word bullet definition per bullet in the bullet library. */
const bulletsReference = (id: BulletId) => `bullets-${id}`;
/** One Word numbering definition per scheme in the numbering library. */
const numbersReference = (id: NumberingId, start = 1) =>
  start === 1 ? `numbers-${id}` : `numbers-${id}-from-${start}`;

type NumberFormat = (typeof LevelFormat)[keyof typeof LevelFormat];
interface NumberLevel {
  format: NumberFormat;
  text: string;
  /** Word's "legal" numbering: parent levels show as decimals ("Section 1.01", not "I.01"). */
  legal?: boolean;
}

/** Word's levels for each scheme; mirrors the `ol[data-numbering]` markers in editor.css. */
function numberLevel(id: NumberingId, level: number): NumberLevel {
  const n = `%${level + 1}`;
  const cycle = <T>(values: [T, T, T]) => values[level % 3] as T;
  switch (id) {
    case "decimal":
      return {
        format: cycle([LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN]),
        text: `${n}.`,
      };
    case "upper-alpha":
      return {
        format: cycle([
          LevelFormat.UPPER_LETTER,
          LevelFormat.LOWER_LETTER,
          LevelFormat.LOWER_ROMAN,
        ]),
        text: `${n}.`,
      };
    case "decimal-zero":
      return {
        format: cycle([
          LevelFormat.DECIMAL_ZERO,
          LevelFormat.LOWER_LETTER,
          LevelFormat.LOWER_ROMAN,
        ]),
        text: `${n}.`,
      };
    case "paren":
      return {
        format: cycle([LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN]),
        text: `${n})`,
      };
    case "legal":
      return {
        format: LevelFormat.DECIMAL,
        text: `${Array.from({ length: level + 1 }, (_, i) => `%${i + 1}`).join(".")}.`,
        legal: level > 0,
      };
    case "roman":
      return {
        format: cycle([LevelFormat.UPPER_ROMAN, LevelFormat.UPPER_LETTER, LevelFormat.DECIMAL]),
        text: `${n}.`,
      };
    case "article":
      if (level === 0) return { format: LevelFormat.UPPER_ROMAN, text: "Article %1." };
      if (level === 1)
        return { format: LevelFormat.DECIMAL_ZERO, text: "Section %1.%2", legal: true };
      return {
        format: level === 2 ? LevelFormat.LOWER_LETTER : LevelFormat.LOWER_ROMAN,
        text: `(${n})`,
      };
  }
}

/** Room for each scheme's widest marker, in CSS pixels. */
const NUMBER_HANGING: Partial<Record<NumberingId, number>> = { legal: 36, article: 84 };

const STYLE_IDS = {
  "no-spacing": "NoSpacing",
  title: "Title",
  subtitle: "Subtitle",
  "subtle-emphasis": "SubtleEmphasis",
  "intense-emphasis": "IntenseEmphasis",
  quote: "Quote",
  "intense-quote": "IntenseQuote",
  caption: "Caption",
} as const;

const HEADING_LEVELS: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

/** "Inter Variable, sans-serif" → "Inter": the name Word looks up. */
function fontName(stack: string) {
  const first =
    stack
      .split(",")[0]
      ?.trim()
      .replace(/^["']|["']$/g, "") ?? "";
  return first.replace(/\s+Variable$/i, "") || "Calibri";
}

const colorCache = new Map<string, string>();

/**
 * Resolves any CSS color (tokens, color-mix, oklch) to a hex Word understands, using the light
 * palette as printed on paper. Translucent colors are blended onto white.
 */
function hexColor(css: string): string {
  const cached = colorCache.get(css);
  if (cached) return cached;

  const root = document.documentElement;
  const wasDark = root.classList.contains("dark");
  // Read the light palette; style is recomputed synchronously, so nothing repaints.
  if (wasDark) root.classList.remove("dark");
  const probe = document.createElement("span");
  probe.style.color = css;
  document.body.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  if (wasDark) root.classList.add("dark");

  let hex = parseCssColor(computed) ?? "000000";
  const canvas = hex === "000000" && !isBlack(computed) ? document.createElement("canvas") : null;
  if (canvas) canvas.width = canvas.height = 1;
  const context = canvas?.getContext("2d", { willReadFrequently: true });
  if (context) {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 1, 1);
    context.fillStyle = computed;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
    hex = [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  colorCache.set(css, hex);
  return hex;
}

const isBlack = (css: string) => parseCssColor(css) === "000000";

const toHex = (channels: number[]) =>
  channels
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

/** sRGB (0–1, already gamma-encoded) blended onto white by alpha. */
const onWhite = (rgb: number[], alpha: number) => rgb.map((v) => v * alpha + (1 - alpha));

const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function oklabToSrgb(l: number, a: number, b: number) {
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map(gamma);
}

/**
 * A computed CSS color (hex, rgb(), color(srgb), oklab(), oklch()) as hex on white, or null when
 * the syntax isn't one of these. Done in code because older WebKit canvases can't parse oklch.
 */
function parseCssColor(css: string): string | null {
  const value = css.trim().toLowerCase();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value);
  if (hexMatch) {
    const digits = hexMatch[1]!;
    return digits.length === 3 ? digits.replace(/./g, "$&$&") : digits;
  }
  const fn = /^([a-z]+)\((.*)\)$/.exec(value);
  if (!fn) return null;
  const [, name = "", body = ""] = fn;
  const [channelPart = "", alphaPart] = body.replace(/,/g, " ").split("/");
  const parts = channelPart.trim().split(/\s+/);
  const num = (part: string | undefined, percentScale = 1) => {
    if (!part || part === "none") return 0;
    return part.endsWith("%") ? (Number.parseFloat(part) / 100) * percentScale : Number(part);
  };
  // rgba(r, g, b, a) carries the alpha as a fourth channel.
  const alphaText = alphaPart?.trim() ?? (parts.length === 4 ? parts.pop() : undefined);
  const alpha = alphaText === undefined ? 1 : num(alphaText, 1);
  if (Number.isNaN(alpha)) return null;

  let rgb: number[];
  switch (name) {
    case "rgb":
    case "rgba":
      rgb = parts.slice(0, 3).map((part) => num(part, 255) / 255);
      break;
    case "color":
      if (parts[0] !== "srgb") return null;
      rgb = parts.slice(1, 4).map((part) => num(part, 1));
      break;
    case "oklab":
      rgb = oklabToSrgb(num(parts[0], 1), num(parts[1], 0.4), num(parts[2], 0.4));
      break;
    case "oklch": {
      const chroma = num(parts[1], 0.4);
      const hue = (num(parts[2]) * Math.PI) / 180;
      rgb = oklabToSrgb(num(parts[0], 1), chroma * Math.cos(hue), chroma * Math.sin(hue));
      break;
    }
    default:
      return null;
  }
  if (rgb.length !== 3 || rgb.some(Number.isNaN)) return null;
  return toHex(onWhite(rgb, alpha));
}

interface ImageInfo {
  data: ArrayBuffer;
  type: "png" | "jpg" | "gif" | "bmp";
  width: number;
  height: number;
}

/** A data: URL as a Blob, without fetch (the desktop CSP's connect-src doesn't allow data:). */
function dataUrlToBlob(src: string): Blob | null {
  const match = /^data:([^;,]*)((?:;[^;,]*)*?),(.*)$/s.exec(src);
  if (!match) return null;
  const [, mime = "", params = "", payload = ""] = match;
  if (!params.includes(";base64")) {
    return new Blob([decodeURIComponent(payload)], { type: mime });
  }
  const binary = atob(payload);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

async function loadImage(src: string): Promise<ImageInfo | null> {
  try {
    const blob = src.startsWith("data:") ? dataUrlToBlob(src) : await (await fetch(src)).blob();
    if (!blob) return null;
    const formats: [string, ImageInfo["type"]][] = [
      ["png", "png"],
      ["jpeg", "jpg"],
      ["jpg", "jpg"],
      ["gif", "gif"],
      ["bmp", "bmp"],
    ];
    const type = formats.find(([mime]) => blob.type.includes(mime))?.[1];
    if (!type) return null;
    const bitmap = await createImageBitmap(blob);
    const info = {
      data: await blob.arrayBuffer(),
      type,
      width: bitmap.width,
      height: bitmap.height,
    };
    bitmap.close();
    return info;
  } catch {
    return null;
  }
}

/** Loads every image up front, since the conversion below is synchronous. */
async function collectImages(node: JSONContent, images: Map<string, ImageInfo | null>) {
  const src = node.type === "image" ? (node.attrs?.src as string | undefined) : undefined;
  if (src && !images.has(src)) images.set(src, await loadImage(src));
  for (const child of node.content ?? []) await collectImages(child, images);
}

type Mark = NonNullable<JSONContent["marks"]>[number];

/**
 * Run formatting for a text node's marks. `bodyFont` is the font a run without its own family
 * has, used to name a weight Word knows ("Roboto Light").
 */
function runOptions(marks: Mark[] | undefined, base: Partial<IRunOptions> = {}, bodyFont = "") {
  const options: { -readonly [K in keyof IRunOptions]?: IRunOptions[K] } = { ...base };
  let weight: number | null = null;
  for (const mark of marks ?? []) {
    const attrs = mark.attrs ?? {};
    switch (mark.type) {
      case "bold":
        options.bold = true;
        break;
      case "italic":
        options.italics = true;
        break;
      case "underline":
        options.underline = {};
        break;
      case "strike":
        options.strike = true;
        break;
      case "subscript":
        options.subScript = true;
        break;
      case "superscript":
        options.superScript = true;
        break;
      case "code":
        options.font = "Courier New";
        options.shading = { type: ShadingType.CLEAR, fill: "F1F1F4", color: "auto" };
        break;
      case "highlight":
        options.shading = {
          type: ShadingType.CLEAR,
          fill: hexColor((attrs.color as string | undefined) ?? "yellow"),
          color: "auto",
        };
        break;
      case "link":
        options.style = "Hyperlink";
        break;
      case "textStyle": {
        if (attrs.color) options.color = hexColor(attrs.color as string);
        if (attrs.fontFamily) options.font = fontName(attrs.fontFamily as string);
        const size = Number.parseFloat((attrs.fontSize as string | null) ?? "");
        if (size) options.size = halfPoints(size);
        if (typeof attrs.fontWeight === "number") weight = attrs.fontWeight;
        break;
      }
      default:
        break;
    }
  }
  // Word has only bold or not: Semibold and heavier are bold; Light, Medium and the like are
  // their own font families in Word ("Roboto Light", "Roboto Medium").
  if (weight !== null && weight >= 600) options.bold = true;
  else if (weight !== null && weight !== 400) {
    const family = typeof options.font === "string" ? options.font : bodyFont;
    const name = FONT_WEIGHT_NAMES[weight];
    if (family && name) options.font = `${family} ${name.replace(" ", "")}`;
  }
  return options as IRunOptions;
}

interface Context {
  images: Map<string, ImageInfo | null>;
  contentWidth: number;
  /** Counter for Word numbering instances; each new numbered list restarts at its start. */
  listInstance: number;
  /** Instance of the numbered list being written, or null when not inside one. */
  activeInstance: number | null;
  /** Numbering scheme of the outermost numbered list being written; nested lists follow it. */
  numbering: NumberingId;
  /** First number of the outermost numbered list being written. */
  listStart: number;
  /** Schemes used with a start other than 1; each needs its own Word definition. */
  customStarts: Map<string, { id: NumberingId; start: number }>;
  /** Bullet of the outermost bulleted list being written. */
  bullet: BulletId;
  /** Run formatting every text run starts from, e.g. bold in table header cells. */
  runBase?: Partial<IRunOptions>;
  /** The document's body font, as Word names it. */
  bodyFont: string;
}

/** The text runs of a paragraph or heading, with links and images. */
function inlineChildren(node: JSONContent, ctx: Context) {
  const children: ParagraphChild[] = [];
  for (const child of node.content ?? []) {
    if (child.type === "text") {
      const run = new TextRun({
        ...runOptions(child.marks, ctx.runBase, ctx.bodyFont),
        text: child.text ?? "",
      });
      const link = child.marks?.find((m) => m.type === "link");
      children.push(
        link
          ? new ExternalHyperlink({ link: (link.attrs?.href as string) ?? "", children: [run] })
          : run,
      );
    } else if (child.type === "hardBreak") {
      children.push(new TextRun({ break: 1 }));
    } else if (child.type === "pageNumber") {
      const format = (child.attrs?.format as PageNumberFormatId | undefined) ?? "plain";
      children.push(
        ...tokenRuns(
          pageNumberTokens(format),
          runOptions(child.marks, ctx.runBase, ctx.bodyFont),
          ctx.bodyFont,
        ),
      );
    } else if (child.type === "image") {
      const image = imageRun(child, ctx);
      if (image) children.push(image);
    }
  }
  return children;
}

function imageRun(node: JSONContent, ctx: Context) {
  const src = node.attrs?.src as string | undefined;
  const info = src ? ctx.images.get(src) : null;
  if (!info) return null;
  const scale = Math.min(1, ctx.contentWidth / info.width);
  return new ImageRun({
    type: info.type,
    data: info.data,
    transformation: { width: info.width * scale, height: info.height * scale },
    altText: {
      name: "Image",
      description: (node.attrs?.alt as string | undefined) ?? "",
      title: (node.attrs?.title as string | undefined) ?? "",
    },
  });
}

/** Paragraph settings from a block's attributes: alignment, indent, line height. */
function blockOptions(node: JSONContent): Partial<IParagraphOptions> {
  const attrs = node.attrs ?? {};
  const align = {
    left: AlignmentType.LEFT,
    center: AlignmentType.CENTER,
    right: AlignmentType.RIGHT,
    justify: AlignmentType.JUSTIFIED,
  }[attrs.textAlign as string];

  // Line spacing is a paragraph setting; older documents kept it on the text instead.
  const lineSpacing =
    (attrs.lineSpacing as string | null | undefined) ??
    node.content
      ?.flatMap((c) => c.marks ?? [])
      .map((m) => m.attrs?.lineHeight as string | null | undefined)
      .find((value) => value && Number.parseFloat(value) > 0);
  const lineValue = Number.parseFloat(lineSpacing ?? "");
  const line =
    lineValue > 0
      ? lineSpacing?.endsWith("px")
        ? { line: twips(lineValue), lineRule: LineRuleType.EXACT }
        : { line: Math.round(lineValue * 240) }
      : {};
  const before = attrs.spacingBefore as number | null | undefined;
  const after = attrs.spacingAfter as number | null | undefined;
  const spacing = {
    ...line,
    ...(typeof before === "number" && { before: twips(before) }),
    ...(typeof after === "number" && { after: twips(after) }),
  };

  const indent = (attrs.indent as number | undefined) ?? 0;
  return {
    ...(align && { alignment: align }),
    ...(indent > 0 && { indent: { left: twips(indent * INDENT_PX) } }),
    ...(Object.keys(spacing).length > 0 && { spacing }),
  };
}

type Block = Paragraph | Table;

function convertBlocks(
  nodes: JSONContent[] | undefined,
  ctx: Context,
  extra: Partial<IParagraphOptions> = {},
  listLevel = -1,
): Block[] {
  const blocks: Block[] = [];
  for (const node of nodes ?? []) blocks.push(...convertBlock(node, ctx, extra, listLevel));
  return blocks;
}

function convertBlock(
  node: JSONContent,
  ctx: Context,
  extra: Partial<IParagraphOptions>,
  listLevel: number,
): Block[] {
  switch (node.type ?? "") {
    case "paragraph": {
      const blockStyle = node.attrs?.blockStyle as keyof typeof STYLE_IDS | null | undefined;
      return [
        new Paragraph({
          ...(blockStyle && { style: STYLE_IDS[blockStyle] }),
          ...blockOptions(node),
          ...extra,
          children: inlineChildren(node, ctx),
        }),
      ];
    }
    case "heading": {
      const level = node.attrs?.level as number;
      const heading = HEADING_LEVELS[level] ?? HeadingLevel.HEADING_1;
      return [
        new Paragraph({
          heading,
          ...blockOptions(node),
          ...extra,
          children: inlineChildren(node, ctx),
        }),
      ];
    }
    case "bulletList":
    case "orderedList": {
      const ordered = node.type === "orderedList";
      // Each numbered list counts from its start, like in the editor; only lists nested
      // directly in a numbered list continue its numbering.
      const outerInstance = ctx.activeInstance;
      const instance = ordered ? (outerInstance ?? ++ctx.listInstance) : ctx.listInstance;
      ctx.activeInstance = ordered ? instance : null;
      if (listLevel < 0) {
        const numbering = node.attrs?.numbering as NumberingId | null | undefined;
        const bullet = node.attrs?.bullet as BulletId | null | undefined;
        ctx.numbering = ordered && numbering ? numbering : "decimal";
        ctx.bullet = !ordered && bullet ? bullet : "disc";
        if (ordered) {
          const start = Number(node.attrs?.start);
          ctx.listStart = Number.isInteger(start) && start > 0 ? start : 1;
        }
      }
      const reference = ordered
        ? numbersReference(ctx.numbering, ctx.listStart)
        : bulletsReference(ctx.bullet);
      if (ordered && ctx.listStart !== 1) {
        ctx.customStarts.set(reference, { id: ctx.numbering, start: ctx.listStart });
      }
      const paragraphs = (node.content ?? []).flatMap((item) =>
        (item.content ?? []).flatMap((child, index) =>
          child.type === "paragraph" && index === 0
            ? convertBlocks([child], ctx, {
                ...extra,
                numbering: { reference, level: listLevel + 1, ...(ordered && { instance }) },
              })
            : child.type === "paragraph"
              ? convertBlocks([child], ctx, {
                  ...extra,
                  indent: { left: twips((listLevel + 2) * 24) },
                })
              : convertBlocks([child], ctx, extra, listLevel + 1),
        ),
      );
      ctx.activeInstance = outerInstance;
      return paragraphs;
    }
    case "taskList":
      return (node.content ?? []).flatMap((item) => {
        const box = item.attrs?.checked ? "☒ " : "☐ ";
        return (item.content ?? []).flatMap((child, index) => {
          if (child.type !== "paragraph" || index > 0)
            return convertBlocks([child], ctx, extra, listLevel + 1);
          return [
            new Paragraph({
              ...blockOptions(child),
              ...extra,
              indent: { left: twips((listLevel + 1) * 24) },
              children: [new TextRun({ text: box }), ...inlineChildren(child, ctx)],
            }),
          ];
        });
      });
    case "blockquote":
      return convertBlocks(node.content, ctx, {
        ...extra,
        indent: { left: twips(16) },
        border: { left: { style: BorderStyle.SINGLE, size: 18, color: "D4D4D8", space: 8 } },
      });
    case "codeBlock": {
      const lines = (node.content ?? [])
        .map((c) => c.text ?? "")
        .join("")
        .split("\n");
      return [
        new Paragraph({
          ...extra,
          shading: { type: ShadingType.CLEAR, fill: "F1F1F4", color: "auto" },
          children: lines.map(
            (line, i) =>
              new TextRun({
                text: line,
                font: "Courier New",
                size: 20,
                ...(i > 0 && { break: 1 }),
              }),
          ),
        }),
      ];
    }
    case "pageBreak":
      return [new Paragraph({ children: [new PageBreak()] })];
    case "horizontalRule":
      return [
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "D4D4D8", space: 1 } },
        }),
      ];
    case "image": {
      const image = imageRun(node, ctx);
      return image ? [new Paragraph({ ...extra, children: [image] })] : [];
    }
    case "table":
      return [convertTable(node, ctx)];
    default:
      return convertBlocks(node.content, ctx, extra, listLevel);
  }
}

function convertTable(node: JSONContent, ctx: Context) {
  const rows = node.content ?? [];
  const columns = Math.max(
    1,
    ...rows.map((row) =>
      (row.content ?? []).reduce((n, cell) => n + ((cell.attrs?.colspan as number) || 1), 0),
    ),
  );
  const stored: ColumnWidth[] = (rows[0]?.content ?? []).flatMap((cell) =>
    Array.from(
      { length: (cell.attrs?.colspan as number) || 1 },
      (_, i) => (cell.attrs?.colwidth as number[] | null | undefined)?.[i] || null,
    ),
  );
  const columnWidths = columnShares(
    Array.from({ length: columns }, (_, i) => stored[i] ?? null),
  ).map((share) => Math.floor(twips(ctx.contentWidth) * share));
  /** For each column, how many more rows a cell from above covers. */
  const covered = columnWidths.map(() => 0);
  /** Finds the columns of a row's cells, skipping those covered from above; returns their widths. */
  const cellWidths = (row: JSONContent) => {
    let column = 0;
    const widths = (row.content ?? []).map((cell) => {
      while ((covered[column] ?? 0) > 0) column += 1;
      const start = column;
      column += (cell.attrs?.colspan as number) || 1;
      covered.fill((cell.attrs?.rowspan as number) || 1, start, column);
      return columnWidths.slice(start, column).reduce((sum, width) => sum + width, 0);
    });
    covered.forEach((left, i) => (covered[i] = Math.max(0, left - 1)));
    return widths;
  };
  const border = { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" };

  return new Table({
    width: { size: twips(ctx.contentWidth), type: WidthType.DXA },
    columnWidths,
    borders: {
      top: border,
      bottom: border,
      left: border,
      right: border,
      insideHorizontal: border,
      insideVertical: border,
    },
    rows: rows.map((row) => {
      const widths = cellWidths(row);
      const height = row.attrs?.height as number | null | undefined;
      return new TableRow({
        ...(height && { height: { value: twips(height), rule: HeightRule.ATLEAST } }),
        children: (row.content ?? []).map((cell, i) => {
          const header = cell.type === "tableHeader";
          const span = (cell.attrs?.colspan as number) || 1;
          const children = convertBlocks(
            cell.content,
            header ? { ...ctx, runBase: { bold: true } } : ctx,
          );
          return new TableCell({
            columnSpan: span,
            rowSpan: (cell.attrs?.rowspan as number) || 1,
            width: { size: widths[i] ?? 0, type: WidthType.DXA },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            ...(header && {
              shading: { type: ShadingType.CLEAR, fill: "F4F4F5", color: "auto" },
            }),
            children: children.length > 0 ? children : [new Paragraph({})],
          });
        }),
        // Leave it out rather than false: readers like mammoth treat any <w:tblHeader> as on.
        tableHeader: (row.content ?? []).every((cell) => cell.type === "tableHeader") || undefined,
      });
    }),
  });
}

/** Text and page number fields (PAGE, NUMPAGES) as runs. */
function tokenRuns(tokens: MarginToken[], base: Partial<IRunOptions>, bodyFont: string) {
  return tokens.map((token) => {
    const run = runOptions(tokenMarks(token), base, bodyFont);
    if (typeof token === "string") return new TextRun({ ...run, text: token });
    if ("text" in token) return new TextRun({ ...run, text: token.text });
    const field = token.field === "page" ? PageNumber.CURRENT : PageNumber.TOTAL_PAGES;
    return new TextRun({ ...run, children: [field] });
  });
}

const PAGE_NUMBER_FORMAT: Record<
  PageNumberStyleId,
  (typeof NumberFormat)[keyof typeof NumberFormat]
> = {
  decimal: NumberFormat.DECIMAL,
  "lower-alpha": NumberFormat.LOWER_LETTER,
  "upper-alpha": NumberFormat.UPPER_LETTER,
  "lower-roman": NumberFormat.LOWER_ROMAN,
  "upper-roman": NumberFormat.UPPER_ROMAN,
};

/**
 * Word headers (or footers) for the first, odd and even pages. A kind of page that needs its own
 * but has nothing on it gets an empty one, so it doesn't fall back to another kind's.
 */
function bandParts(
  setup: NonNullable<DocxSetup["headerFooter"]>,
  band: "header" | "footer",
  contentWidth: number,
  bodyFont: string,
  make: (paragraph: Paragraph) => Header | Footer,
  /** Only the document's first section has a first-page header. */
  firstSection: boolean,
) {
  const { margins, oddEven } = setup;
  const differentFirst = setup.differentFirst && firstSection;
  const line = (variant: keyof MarginBands) => margins[variant][band];
  if (!line("odd") && !(differentFirst && line("first")) && !(oddEven && line("even")))
    return undefined;
  const part = (variant: keyof MarginBands) => {
    const content = line(variant);
    return make(content ? marginParagraph(content, contentWidth, bodyFont) : new Paragraph({}));
  };
  return {
    default: part("odd"),
    ...(differentFirst && { first: part("first") }),
    ...(oddEven && { even: part("even") }),
  };
}

/**
 * A header or footer line as one paragraph: left text, then a tab to a center stop and a tab to
 * a right stop, the way Word's own header layout works. Page numbers become fields.
 */
function marginParagraph(line: MarginLine, contentWidth: number, bodyFont: string) {
  const run = { size: halfPoints(12), color: hexColor("var(--muted-foreground)") };
  const children: ParagraphChild[] = [];
  MARGIN_ALIGNMENTS.forEach((align, index) => {
    if (index > 0) children.push(new TextRun({ ...run, children: [new Tab()] }));
    children.push(...tokenRuns(line[align], run, bodyFont));
  });
  return new Paragraph({
    spacing: { before: 0, after: 0 },
    tabStops: [
      { type: TabStopType.CENTER, position: twips(contentWidth / 2) },
      { type: TabStopType.RIGHT, position: twips(contentWidth) },
    ],
    children,
  });
}

/** Builds the .docx file for the document. */
export async function exportDocx(setup: DocxSetup): Promise<Blob> {
  const images = new Map<string, ImageInfo | null>();
  await collectImages(setup.doc, images);

  // Sections (Layout › Orientation): the blocks between section breaks, with their orientation.
  const portrait = {
    width: Math.min(setup.width, setup.height),
    height: Math.max(setup.width, setup.height),
  };
  const groups: { landscape: boolean; content: JSONContent[] }[] = [
    { landscape: setup.landscape, content: [] },
  ];
  for (const node of setup.doc.content ?? []) {
    if (node.type === "sectionBreak")
      groups.push({ landscape: node.attrs?.orientation !== "portrait", content: [] });
    else groups[groups.length - 1]!.content.push(node);
  }
  // A section break at the very start leaves nothing before it.
  if (groups.length > 1 && groups[0]!.content.length === 0) groups.shift();
  const widthOf = (landscape: boolean) =>
    (landscape ? portrait.height : portrait.width) - setup.marginLeft - setup.marginRight;

  const ctx: Context = {
    bodyFont: fontName(setup.bodyFont),
    images,
    contentWidth: widthOf(groups[0]!.landscape),
    listInstance: 0,
    activeInstance: null,
    numbering: "decimal",
    listStart: 1,
    customStarts: new Map(),
    bullet: "disc",
  };
  const bodies = groups.map((group) => {
    ctx.contentWidth = widthOf(group.landscape);
    return convertBlocks(group.content, ctx);
  });

  const headingColor = hexColor(setup.headingColor);
  const muted = hexColor("var(--muted-foreground)");
  const accent = hexColor(setup.accentColor ?? "var(--primary)");
  const headingFont = fontName(setup.headingFont);
  const after = twips(setup.paragraphSpacingEm * BODY_SIZE_PX);
  const listLevels = (level: (level: number) => NumberLevel, hanging = 18, start = 1) =>
    Array.from({ length: 9 }, (_, index) => {
      const { format, text, legal } = level(index);
      return {
        level: index,
        ...(index === 0 && start !== 1 && { start }),
        format,
        text,
        ...(legal && { isLegalNumberingStyle: true }),
        alignment: AlignmentType.LEFT,
        style: {
          paragraph: {
            indent: { left: twips(24 * (index + 1) + hanging - 18), hanging: twips(hanging) },
          },
        },
      };
    });

  const headerFooter = setup.headerFooter;

  const document = new Document({
    title: setup.title,
    ...(headerFooter?.oddEven && { evenAndOddHeaderAndFooters: true }),
    ...(setup.pageColor && { background: { color: hexColor(setup.pageColor) } }),
    creator: "Editor",
    styles: {
      default: {
        document: {
          run: {
            font: fontName(setup.bodyFont),
            size: halfPoints(BODY_SIZE_PX),
            color: setup.textColor ? hexColor(setup.textColor) : "27272A",
          },
          paragraph: { spacing: { after, line: 360 } },
        },
        heading1: {
          run: { font: headingFont, size: halfPoints(32), bold: true, color: headingColor },
          paragraph: { spacing: { before: twips(24), after } },
        },
        heading2: {
          run: { font: headingFont, size: halfPoints(24), bold: true, color: headingColor },
          paragraph: { spacing: { before: twips(20), after } },
        },
        heading3: {
          run: { font: headingFont, size: halfPoints(19), bold: true, color: headingColor },
          paragraph: { spacing: { before: twips(16), after } },
        },
        heading4: {
          run: { font: headingFont, size: halfPoints(17), bold: true, color: headingColor },
          paragraph: { spacing: { before: twips(16), after } },
        },
        heading5: {
          run: { font: headingFont, size: halfPoints(16), bold: true, color: headingColor },
          paragraph: { spacing: { before: twips(12), after } },
        },
        heading6: {
          run: {
            font: headingFont,
            size: halfPoints(14),
            bold: true,
            allCaps: true,
            color: headingColor,
          },
          paragraph: { spacing: { before: twips(12), after } },
        },
        hyperlink: {
          run: { color: hexColor(setup.accentColor ?? "var(--primary)"), underline: {} },
        },
      },
      paragraphStyles: [
        {
          id: "NoSpacing",
          name: "No Spacing",
          basedOn: "Normal",
          paragraph: { spacing: { after: 0, before: 0 } },
        },
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          next: "Normal",
          run: { font: headingFont, size: halfPoints(40), bold: true },
        },
        {
          id: "Subtitle",
          name: "Subtitle",
          basedOn: "Normal",
          next: "Normal",
          run: { font: headingFont, size: halfPoints(20), color: muted },
        },
        {
          id: "SubtleEmphasis",
          name: "Subtle Emphasis",
          basedOn: "Normal",
          run: { italics: true, color: muted },
        },
        {
          id: "IntenseEmphasis",
          name: "Intense Emphasis",
          basedOn: "Normal",
          run: { italics: true, bold: true, color: accent },
        },
        {
          id: "Quote",
          name: "Quote",
          basedOn: "Normal",
          run: { italics: true, color: muted },
          paragraph: {
            alignment: AlignmentType.CENTER,
            indent: { left: twips(32), right: twips(32) },
          },
        },
        {
          id: "IntenseQuote",
          name: "Intense Quote",
          basedOn: "Normal",
          run: { italics: true, color: accent },
          paragraph: {
            alignment: AlignmentType.CENTER,
            indent: { left: twips(48), right: twips(48) },
            border: {
              top: { style: BorderStyle.SINGLE, size: 4, color: accent, space: 8 },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: accent, space: 8 },
            },
          },
        },
        {
          id: "Caption",
          name: "Caption",
          basedOn: "Normal",
          next: "Normal",
          run: { italics: true, size: halfPoints(12), color: muted },
        },
      ],
    },
    numbering: {
      config: [
        ...BULLET_FORMATS.map(({ id, symbol }) => ({
          reference: bulletsReference(id),
          levels: listLevels((l) => ({
            format: LevelFormat.BULLET,
            text: [symbol, "◦", "▪"][l % 3] ?? "•",
          })),
        })),
        ...NUMBERING_FORMATS.map(({ id }) => ({
          reference: numbersReference(id),
          levels: listLevels((l) => numberLevel(id, l), NUMBER_HANGING[id]),
        })),
        ...[...ctx.customStarts].map(([reference, { id, start }]) => ({
          reference,
          levels: listLevels((l) => numberLevel(id, l), NUMBER_HANGING[id], start),
        })),
      ],
    },
    // Each section gets its own headers, so their tab stops fit its page width.
    sections: groups.map((group, index) => {
      const body = bodies[index] ?? [];
      const width = widthOf(group.landscape);
      const firstSection = index === 0;
      const headers =
        headerFooter &&
        bandParts(
          headerFooter,
          "header",
          width,
          ctx.bodyFont,
          (p) => new Header({ children: [p] }),
          firstSection,
        );
      const footers =
        headerFooter &&
        bandParts(
          headerFooter,
          "footer",
          width,
          ctx.bodyFont,
          (p) => new Footer({ children: [p] }),
          firstSection,
        );
      return {
        properties: {
          ...(firstSection && headerFooter?.differentFirst && { titlePage: true }),
          page: {
            // Word wants the portrait size plus the orientation.
            size: {
              width: twips(portrait.width),
              height: twips(portrait.height),
              orientation: group.landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: {
              top: twips(setup.marginTop),
              bottom: twips(setup.marginBottom),
              left: twips(setup.marginLeft),
              right: twips(setup.marginRight),
              ...(headerFooter && {
                header: twips(headerFooter.headerOffset),
                footer: twips(headerFooter.footerOffset),
              }),
            },
            // Numbering starts in the first section and runs on through the others.
            ...(headerFooter && {
              pageNumbers: {
                ...(firstSection && { start: headerFooter.pageNumberStart }),
                formatType: PAGE_NUMBER_FORMAT[headerFooter.pageNumberStyle],
              },
            }),
          },
        },
        ...(headers && { headers }),
        ...(footers && { footers }),
        children: body.length > 0 ? body : [new Paragraph({})],
      };
    }),
  });

  return Packer.toBlob(document);
}
