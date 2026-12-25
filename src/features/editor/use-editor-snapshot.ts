import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

import { PARAGRAPH_STYLES, type StyleId } from "./document-presets";
import { useHeaderFooterEditing } from "./use-header-footer-editing";
import { getBlockSpacing, getBullet, getDocumentStyle, getNumbering } from "./extensions";

export type TextAlignment = "left" | "center" | "right" | "justify";

const NODE_LABELS: Record<string, string> = {
  bulletList: "Bulleted list",
  orderedList: "Numbered list",
  taskList: "Checklist",
  listItem: "List item",
  taskItem: "Checklist item",
  blockquote: "Quote",
  codeBlock: "Code block",
  table: "Table",
  tableRow: "Row",
  tableCell: "Cell",
  tableHeader: "Header cell",
};

/** The formatting at the selection; also works in a header or footer's smaller editor. */
function takeSelection(editor: Editor) {
  const textStyle = editor.getAttributes("textStyle");
  const style: StyleId = getDocumentStyle(editor);
  const alignment = (["left", "center", "right", "justify"] as const).find((value) =>
    editor.isActive({ textAlign: value }),
  );

  const { $from } = editor.state.selection;
  /** Ancestors of the cursor, outermost first, for the panel's breadcrumb. */
  const path: { key: string; label: string }[] = [];
  for (let depth = 1; depth < $from.depth; depth++) {
    const name = $from.node(depth).type.name;
    const label = NODE_LABELS[name];
    if (label) path.push({ key: `${depth}-${name}`, label });
  }
  path.push({
    key: "block",
    label: PARAGRAPH_STYLES.find((s) => s.id === style)?.label ?? "Paragraph",
  });

  return {
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    subscript: editor.isActive("subscript"),
    superscript: editor.isActive("superscript"),
    code: editor.isActive("code"),
    link: editor.isActive("link"),
    linkHref: (editor.getAttributes("link").href as string | undefined) ?? "",
    highlight: (editor.getAttributes("highlight").color as string | undefined) ?? null,
    color: (textStyle.color as string | undefined) ?? null,
    fontFamily: (textStyle.fontFamily as string | undefined) ?? null,
    fontSize: (textStyle.fontSize as string | undefined) ?? null,
    fontWeight: (textStyle.fontWeight as number | undefined) ?? null,
    ...getBlockSpacing(editor),
    bulletList: editor.isActive("bulletList"),
    bullet: getBullet(editor),
    orderedList: editor.isActive("orderedList"),
    numbering: getNumbering(editor),
    taskList: editor.isActive("taskList"),
    blockquote: editor.isActive("blockquote"),
    codeBlock: editor.isActive("codeBlock"),
    inTable: editor.isActive("table"),
    alignment: alignment ?? ("left" satisfies TextAlignment),
    style,
    path,
  };
}

function takeSnapshot(editor: Editor) {
  return {
    ...takeSelection(editor),
    words: editor.storage.characterCount.words(),
    characters: editor.storage.characterCount.characters(),
  };
}

export type EditorSnapshot = ReturnType<typeof takeSnapshot>;

/** What the toolbar and panel need to know about the selection, refreshed on every change. */
export function useEditorSnapshot(editor: Editor): EditorSnapshot {
  return useEditorState({ editor, selector: ({ editor: current }) => takeSnapshot(current) });
}

/**
 * What formatting controls and Undo act on: the header or footer while one is edited, or else the
 * document. A header or footer is one line of text, so `inBand` turns off paragraph-only controls.
 */
export function useFormatTarget(editor: Editor, snapshot: EditorSnapshot) {
  const bandEditor = useHeaderFooterEditing((s) => s.bandEditor);
  const band = useHeaderFooterEditing((s) => s.editing?.band);
  const selection = useEditorState({
    editor: bandEditor,
    selector: ({ editor: current }) => current && takeSelection(current),
  });
  if (!bandEditor || !selection) return { editor, snapshot, inBand: false };
  const path = [{ key: "block", label: band === "footer" ? "Footer" : "Header" }];
  return { editor: bandEditor, snapshot: { ...snapshot, ...selection, path }, inBand: true };
}
