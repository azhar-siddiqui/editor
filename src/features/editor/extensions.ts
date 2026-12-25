import { Extension, type ChainedCommands, type Editor } from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { Color, TextStyleKit } from "@tiptap/extension-text-style";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import type { Transaction } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";

import {
  BULLET_FORMATS,
  NUMBERING_FORMATS,
  type BulletId,
  type NumberingId,
  type StyleId,
} from "./document-presets";
import { FindReplace } from "./find-replace";
import { FitTableView } from "./fit-table-view";
import { PageBreak, PageLayout, PageNumberField, SectionBreak } from "./page-layout";
import { TableResize } from "./table-resize";

/** Paragraph variants that aren't headings ("Title", "Quote", …). */
type BlockStyle = Exclude<StyleId, "normal" | `heading-${HeadingLevel}`>;

const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;
type HeadingLevel = (typeof HEADING_LEVELS)[number];

const FONT_WEIGHTS = new Set(["100", "200", "300", "400", "500", "600", "700", "800", "900"]);

const MAX_INDENT = 8;

/**
 * Paragraph spacing, like Word's: line spacing as a multiple ("1.15") or exact ("24px"), and
 * space before/after in px. null keeps the document's default.
 */
export interface BlockSpacing {
  lineSpacing: string | null;
  spacingBefore: number | null;
  spacingAfter: number | null;
}

const LINE_SPACING = /^\d+(\.\d+)?(px)?$/;

/** A px length from inline CSS ("12px" → 12), or null for anything else. */
function parsePx(value: string) {
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match ? Number(match[1]) : null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    documentStyles: {
      /** Applies a gallery style (Normal, Heading 1, Title, …) to the selected blocks. */
      setDocumentStyle: (style: StyleId) => ReturnType;
      indent: () => ReturnType;
      outdent: () => ReturnType;
      /**
       * Numbers the selection with a scheme from the numbering library (making it a numbered
       * list first), or takes it out of the numbered list with `null`.
       */
      setNumbering: (format: NumberingId | null) => ReturnType;
      /** Like setNumbering, for the bulleted list and its bullet library. */
      setBullet: (bullet: BulletId | null) => ReturnType;
      /** Line spacing and space before/after for the selected paragraphs and headings. */
      setBlockSpacing: (spacing: Partial<BlockSpacing>) => ReturnType;
    };
    fontWeight: {
      /** A weight from 100 to 900 (Light, Medium, …); Bold has its own mark. */
      setFontWeight: (weight: number) => ReturnType;
      unsetFontWeight: () => ReturnType;
    };
  }
}

/**
 * Adds a `blockStyle` attribute to paragraphs, an `indent` level to paragraphs and headings,
 * and commands for the style gallery and the indent buttons.
 */
const DocumentStyles = Extension.create({
  name: "documentStyles",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          blockStyle: {
            default: null,
            parseHTML: (element) => element.getAttribute("data-style"),
            renderHTML: (attributes) =>
              attributes.blockStyle ? { "data-style": attributes.blockStyle as string } : {},
          },
        },
      },
      {
        types: ["paragraph", "heading"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => Number(element.getAttribute("data-indent")) || 0,
            renderHTML: (attributes) =>
              attributes.indent ? { "data-indent": String(attributes.indent as number) } : {},
          },
          lineSpacing: {
            default: null,
            parseHTML: (element) => {
              const value = element.style.lineHeight.trim();
              return LINE_SPACING.test(value) ? value : null;
            },
            renderHTML: (attributes) => {
              const value = attributes.lineSpacing as string | null;
              return value && LINE_SPACING.test(value) ? { style: `line-height: ${value}` } : {};
            },
          },
          spacingBefore: {
            default: null,
            parseHTML: (element) => parsePx(element.style.marginTop),
            renderHTML: (attributes) => {
              const value = attributes.spacingBefore as number | null;
              return typeof value === "number" ? { style: `margin-top: ${value}px` } : {};
            },
          },
          spacingAfter: {
            default: null,
            parseHTML: (element) => parsePx(element.style.marginBottom),
            // data-spacing-after lets editor.css drop the next block's default space, so "After"
            // sets the gap below (see editor.css).
            renderHTML: (attributes) => {
              const value = attributes.spacingAfter as number | null;
              return typeof value === "number"
                ? { style: `margin-bottom: ${value}px`, "data-spacing-after": "" }
                : {};
            },
          },
        },
      },
      {
        // Set on the outermost bulleted list; nested lists keep their default bullets.
        types: ["bulletList"],
        attributes: {
          bullet: {
            default: null,
            parseHTML: (element) => {
              const value = element.getAttribute("data-bullet");
              return BULLET_FORMATS.some((f) => f.id === value) ? value : null;
            },
            renderHTML: (attributes) =>
              attributes.bullet ? { "data-bullet": attributes.bullet as string } : {},
          },
        },
      },
      {
        // Set on the outermost numbered list; nested lists follow it (see editor.css).
        types: ["orderedList"],
        attributes: {
          numbering: {
            default: null,
            parseHTML: (element) => {
              const value = element.getAttribute("data-numbering");
              return NUMBERING_FORMATS.some((f) => f.id === value) ? value : null;
            },
            // Also hands the list's start number to the CSS counters (`--list-start`).
            renderHTML: (attributes) => {
              const start = Number(attributes.start) || 1;
              return {
                ...(attributes.numbering && { "data-numbering": attributes.numbering as string }),
                ...(start !== 1 && { style: `--list-start: ${start - 1}` }),
              };
            },
          },
        },
      },
    ];
  },

  addKeyboardShortcuts() {
    return {
      "Mod-\\": () => this.editor.chain().unsetAllMarks().unsetLineHeight().run(),
    };
  },

  addCommands() {
    return {
      setDocumentStyle:
        (style) =>
        ({ chain }) => {
          switch (style) {
            case "heading-1":
            case "heading-2":
            case "heading-3":
            case "heading-4":
            case "heading-5":
            case "heading-6":
              return chain()
                .setHeading({ level: Number(style.slice(-1)) as HeadingLevel })
                .run();
            case "normal":
              return applyBlockStyle(chain(), null);
            case "no-spacing":
            case "title":
            case "subtitle":
            case "subtle-emphasis":
            case "intense-emphasis":
            case "quote":
            case "intense-quote":
            case "caption":
              return applyBlockStyle(chain(), style satisfies BlockStyle);
          }
        },

      indent:
        () =>
        ({ editor, commands, tr, dispatch }) => {
          if (editor.isActive("listItem")) return commands.sinkListItem("listItem");
          if (editor.isActive("taskItem")) return commands.sinkListItem("taskItem");
          return shiftIndent(tr, dispatch, 1);
        },

      outdent:
        () =>
        ({ editor, commands, tr, dispatch }) => {
          if (editor.isActive("listItem")) return commands.liftListItem("listItem");
          if (editor.isActive("taskItem")) return commands.liftListItem("taskItem");
          return shiftIndent(tr, dispatch, -1);
        },

      setNumbering:
        (format) =>
        ({ editor, chain }) => {
          const inList = editor.isActive("orderedList");
          if (format === null) return inList ? chain().toggleOrderedList().run() : true;
          return chain()
            .command(({ commands }) => inList || commands.toggleOrderedList())
            .command(({ tr }) =>
              setOutermostListAttrs(tr, "orderedList", {
                numbering: format === "decimal" ? null : format,
              }),
            )
            .run();
        },

      setBlockSpacing:
        (spacing) =>
        ({ chain }) => {
          const next = chain()
            .updateAttributes("paragraph", spacing)
            .updateAttributes("heading", spacing);
          // Older documents kept line height on the text; clear it from the whole paragraphs
          // (and the typing marks) so the paragraph's wins.
          if ("lineSpacing" in spacing) {
            next.unsetLineHeight().command(({ tr }) => {
              clearTextLineHeight(tr);
              return true;
            });
          }
          next.run();
          return true;
        },

      setBullet:
        (bullet) =>
        ({ editor, chain }) => {
          const inList = editor.isActive("bulletList");
          if (bullet === null) return inList ? chain().toggleBulletList().run() : true;
          return chain()
            .command(({ commands }) => inList || commands.toggleBulletList())
            .command(({ tr }) =>
              setOutermostListAttrs(tr, "bulletList", {
                bullet: bullet === "disc" ? null : bullet,
              }),
            )
            .run();
        },
    };
  },
});

/**
 * Sets a paragraph style. Only headings are turned into paragraphs: setParagraph() on a paragraph
 * is a no-op that falls back to clearNodes(), which would lift it out of its list or quote.
 */
function applyBlockStyle(chain: ChainedCommands, blockStyle: BlockStyle | null) {
  return chain
    .command(({ editor, commands }) => !editor.isActive("heading") || commands.setParagraph())
    .updateAttributes("paragraph", { blockStyle })
    .run();
}

/** Removes line height kept on text (older documents) from every block the selection touches. */
function clearTextLineHeight(tr: Transaction) {
  const { from, to } = tr.selection;
  tr.doc.nodesBetween(from, to, (block, blockPos) => {
    if (!block.isTextblock) return true;
    block.descendants((child, offset) => {
      const mark = child.marks.find((m) => m.type.name === "textStyle" && m.attrs.lineHeight);
      if (!child.isText || !mark) return;
      const start = blockPos + 1 + offset;
      tr.addMark(
        start,
        start + child.nodeSize,
        mark.type.create({ ...mark.attrs, lineHeight: null }),
      );
    });
    return false;
  });
}

/** Updates the outermost list of the given type around the selection. */
function setOutermostListAttrs(tr: Transaction, type: string, attrs: Record<string, unknown>) {
  const { $from } = tr.selection;
  for (let depth = 1; depth <= $from.depth; depth++) {
    const node = $from.node(depth);
    if (node.type.name !== type) continue;
    tr.setNodeMarkup($from.before(depth), undefined, { ...node.attrs, ...attrs });
    return true;
  }
  return false;
}

/** Attributes of the outermost list of the given type around the cursor, or null outside one. */
function outermostListAttrs(editor: Editor, type: string) {
  const { $from } = editor.state.selection;
  for (let depth = 1; depth <= $from.depth; depth++) {
    const node = $from.node(depth);
    if (node.type.name === type) return node.attrs;
  }
  return null;
}

function shiftIndent(
  tr: Transaction,
  dispatch: ((tr: Transaction) => void) | undefined,
  delta: number,
) {
  const { from, to } = tr.selection;
  let changed = false;
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "paragraph" && node.type.name !== "heading") return true;
    const current = (node.attrs.indent as number | undefined) ?? 0;
    const next = Math.min(MAX_INDENT, Math.max(0, current + delta));
    if (next !== current) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
      changed = true;
    }
    return false;
  });
  if (changed && dispatch) dispatch(tr);
  return changed;
}

/** Reads which gallery style the cursor's block has. */
/**
 * Font weights other than Bold (Light, Medium, Black, …) on the textStyle mark. Written as
 * data-font-weight with a --font-weight variable (editor.css), not an inline font-weight, so
 * the Bold mark's own parse rule doesn't take Medium or Semibold text for bold on reload.
 */
export const FontWeight = Extension.create({
  name: "fontWeight",

  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontWeight: {
            default: null,
            parseHTML: (element) => {
              const own = element.getAttribute("data-font-weight");
              if (own && FONT_WEIGHTS.has(own)) return Number(own);
              // Pasted light weights; heavier ones are the Bold mark's.
              const pasted = element.style.fontWeight;
              return ["100", "200", "300"].includes(pasted) ? Number(pasted) : null;
            },
            renderHTML: (attributes) => {
              const weight = String(attributes.fontWeight ?? "");
              return FONT_WEIGHTS.has(weight)
                ? { "data-font-weight": weight, style: `--font-weight: ${weight}` }
                : {};
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontWeight:
        (weight) =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontWeight: weight }).run(),
      unsetFontWeight:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontWeight: null }).removeEmptyTextStyle().run(),
    };
  },
});

/**
 * Text color that also stays readable in the dark theme. Pasted text (Google Docs, web pages)
 * often sets black on every run; the color is kept as is, and also passed as --text-color so
 * editor.css can lighten it on the dark page, like Word's and Docs' dark modes.
 */
export const ThemedColor = Color.extend({
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          color: {
            default: null,
            parseHTML: (element) => element.style.color.replace(/['"]+/g, "") || null,
            renderHTML: (attributes) => {
              const color = attributes.color as string | null;
              if (!color || /[;{}]/.test(color)) return {};
              return { style: `color: ${color}; --text-color: ${color}` };
            },
          },
        },
      },
    ];
  },
});

/** The numbering scheme of the numbered list around the cursor, or null outside one. */
export function getNumbering(editor: Editor): NumberingId | null {
  const attrs = outermostListAttrs(editor, "orderedList");
  return attrs ? ((attrs.numbering as NumberingId | null) ?? "decimal") : null;
}

/** The spacing of the paragraph or heading at the cursor. */
export function getBlockSpacing(editor: Editor): BlockSpacing {
  const attrs = editor.isActive("heading")
    ? editor.getAttributes("heading")
    : editor.getAttributes("paragraph");
  const legacy = editor.getAttributes("textStyle").lineHeight as string | undefined;
  return {
    lineSpacing: (attrs.lineSpacing as string | null | undefined) ?? legacy ?? null,
    spacingBefore: (attrs.spacingBefore as number | null | undefined) ?? null,
    spacingAfter: (attrs.spacingAfter as number | null | undefined) ?? null,
  };
}

/** The bullet of the bulleted list around the cursor, or null outside one. */
export function getBullet(editor: Editor): BulletId | null {
  const attrs = outermostListAttrs(editor, "bulletList");
  return attrs ? ((attrs.bullet as BulletId | null) ?? "disc") : null;
}

export function getDocumentStyle(editor: Editor): StyleId {
  for (const level of HEADING_LEVELS) {
    if (editor.isActive("heading", { level })) return `heading-${level}`;
  }
  const blockStyle = editor.getAttributes("paragraph").blockStyle as BlockStyle | null | undefined;
  return blockStyle ?? "normal";
}

export function createExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [...HEADING_LEVELS] },
      link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
    }),
    TextStyleKit.configure({ color: false }),
    ThemedColor,
    FontWeight,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    TaskList,
    TaskItem.configure({ nested: true }),
    Image.configure({ allowBase64: true }),
    // TableResize replaces the built-in column resizer, which only knows px-wide tables.
    TableKit.configure({ table: { resizable: false, View: FitTableView } }),
    TableResize,
    CharacterCount,
    Placeholder.configure({ placeholder: "Start writing…" }),
    DocumentStyles,
    PageBreak,
    SectionBreak,
    PageNumberField,
    PageLayout,
    FindReplace,
  ];
}
