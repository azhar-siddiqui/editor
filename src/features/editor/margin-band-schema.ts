import { Extension, Node, type JSONContent } from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";

import { MARGIN_ALIGNMENTS } from "./document-presets";
import { FontWeight, ThemedColor } from "./extensions";
import {
  FIELD_CHARS,
  parseBandText,
  type BandMark,
  type BandText,
  type MarginField,
} from "./header-footer";

/**
 * The editor for a header or footer line: one paragraph of text and page fields, with the
 * document's text formatting and alignment. Drawn by margin-tokens.tsx when not edited.
 */

const Line = Node.create({ name: "doc", topNode: true, content: "paragraph" });

const Paragraph = Node.create({
  name: "paragraph",
  content: "inline*",
  parseHTML: () => [{ tag: "p" }],
  renderHTML: () => ["p", 0],
});

/** Page number or page count. editor.css fills in the value from variables on the band. */
const Field = Node.create({
  name: "marginField",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({
    field: {
      default: "page" satisfies MarginField,
      parseHTML: (element) =>
        element.getAttribute("data-margin-field") === "pages" ? "pages" : "page",
      renderHTML: (attributes) => ({ "data-margin-field": String(attributes.field) }),
    },
  }),
  parseHTML: () => [{ tag: "span[data-margin-field]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", HTMLAttributes],
});

const ClearFormatting = Extension.create({
  name: "clearFormatting",
  addKeyboardShortcuts() {
    return { "Mod-\\": () => this.editor.commands.unsetAllMarks() };
  },
});

export const BAND_EXTENSIONS = [
  Line,
  Paragraph,
  Field,
  // Bold, italic, underline, strikethrough, code and undo; one line has no blocks or lists.
  StarterKit.configure({
    document: false,
    paragraph: false,
    heading: false,
    blockquote: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    listKeymap: false,
    codeBlock: false,
    hardBreak: false,
    horizontalRule: false,
    link: false,
    dropcursor: false,
    gapcursor: false,
    trailingNode: false,
  }),
  // Line height keeps its command, for Clear formatting, but a single line doesn't store one.
  TextStyleKit.configure({ color: false, backgroundColor: false, lineHeight: { types: [] } }),
  ThemedColor,
  FontWeight,
  Highlight.configure({ multicolor: true }),
  Subscript,
  Superscript,
  TextAlign.configure({ types: ["paragraph"], alignments: [...MARGIN_ALIGNMENTS] }),
  ClearFormatting,
];

export function bandContent({ text, align, runs }: BandText): JSONContent {
  const content = (runs ?? [{ text, marks: [] }]).flatMap((run) =>
    parseBandText(run.text).map((token) => ({
      ...(typeof token === "string"
        ? { type: "text", text: token }
        : { type: "marginField", attrs: { field: token.field } }),
      marks: run.marks,
    })),
  );
  return { type: "doc", content: [{ type: "paragraph", attrs: { textAlign: align }, content }] };
}

/** The stored text, formatting and alignment for the editor's content; reverses bandContent(). */
export function bandContentText(doc: ProseMirrorNode): BandText {
  const runs: NonNullable<BandText["runs"]> = [];
  doc.descendants((node) => {
    if (!node.isInline) return;
    const field = node.attrs.field === "pages" ? FIELD_CHARS.pages : FIELD_CHARS.page;
    runs.push({
      text: node.isText ? (node.text ?? "") : field,
      marks: node.marks.map((mark) => mark.toJSON() as BandMark),
    });
  });
  const align = MARGIN_ALIGNMENTS.find((value) => value === doc.firstChild?.attrs.textAlign);
  return {
    text: runs.map((run) => run.text).join(""),
    align: align ?? "left",
    runs: runs.some((run) => run.marks.length > 0) ? runs : undefined,
  };
}
