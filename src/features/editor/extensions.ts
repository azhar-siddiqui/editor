import { Extension, type Editor } from "@tiptap/core";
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

import type { StyleId } from "./document-presets";
import { FitTableView } from "./fit-table-view";
import { PageBreak, PageLayout } from "./page-layout";

/** Paragraph variants that aren't headings ("Title", "Quote", …). */
type BlockStyle = Exclude<StyleId, "normal" | "heading-1" | "heading-2" | "heading-3">;

const MAX_INDENT = 8;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    documentStyles: {
      /** Applies a gallery style (Normal, Heading 1, Title, …) to the selected blocks. */
      setDocumentStyle: (style: StyleId) => ReturnType;
      indent: () => ReturnType;
      outdent: () => ReturnType;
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
              return chain().setHeading({ level: 1 }).run();
            case "heading-2":
              return chain().setHeading({ level: 2 }).run();
            case "heading-3":
              return chain().setHeading({ level: 3 }).run();
            case "normal":
              return chain()
                .setParagraph()
                .updateAttributes("paragraph", { blockStyle: null })
                .run();
            case "no-spacing":
            case "title":
            case "subtitle":
            case "subtle-emphasis":
            case "quote":
              return chain()
                .setParagraph()
                .updateAttributes("paragraph", { blockStyle: style satisfies BlockStyle })
                .run();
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
    };
  },
});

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
 * Text color that also stays readable in the dark theme. Pasted text (Google Docs, web pages)
 * often sets black on every run; the color is kept as is, and also passed as --text-color so
 * editor.css can lighten it on the dark page, like Word's and Docs' dark modes.
 */
const ThemedColor = Color.extend({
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

export function getDocumentStyle(editor: Editor): StyleId {
  for (const level of [1, 2, 3] as const) {
    if (editor.isActive("heading", { level })) return `heading-${level}`;
  }
  const blockStyle = editor.getAttributes("paragraph").blockStyle as BlockStyle | null | undefined;
  return blockStyle ?? "normal";
}

export function createExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
    }),
    TextStyleKit.configure({ color: false }),
    ThemedColor,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    TaskList,
    TaskItem.configure({ nested: true }),
    Image.configure({ allowBase64: true }),
    TableKit.configure({ table: { resizable: true, View: FitTableView } }),
    CharacterCount,
    Placeholder.configure({ placeholder: "Start writing…" }),
    DocumentStyles,
    PageBreak,
    PageLayout,
  ];
}
