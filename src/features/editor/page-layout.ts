import { Extension, Node } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import type { PageNumberFormatId } from "./document-presets";

/**
 * Word-style pages on screen. The document is one flow of text; this plugin adds invisible
 * spacers (decorations, so the document itself never changes) that push any block which would
 * cross a page's bottom margin to the top of the next page. usePageLayout measures the blocks
 * and sends the spacers here.
 */

export interface Spacer {
  /** Document position the spacer sits before. */
  pos: number;
  height: number;
  /** Set when the spacer goes between table rows: it is then a row spanning this many columns. */
  columns?: number;
}

export const pageLayoutKey = new PluginKey<DecorationSet>("pageLayout");

function spacerWidget({ pos, height, columns }: Spacer) {
  return Decoration.widget(
    pos,
    () => {
      if (columns) {
        // An empty full-width row: the table stops at the page's bottom margin and goes on at the
        // top of the next page, with borders closing it on both sides.
        const element = document.createElement("tr");
        element.className = "page-spacer";
        element.setAttribute("aria-hidden", "true");
        element.contentEditable = "false";
        const cell = element.appendChild(document.createElement("td"));
        // The table's own column count: a larger span would add columns to a fixed-layout table.
        cell.colSpan = columns;
        cell.style.height = `${height}px`;
        return element;
      }
      const element = document.createElement("div");
      element.className = "page-spacer";
      element.setAttribute("aria-hidden", "true");
      element.contentEditable = "false";
      element.style.height = `${height}px`;
      return element;
    },
    { side: -1, key: `page-spacer-${pos}-${height}-${columns ?? 0}`, ignoreSelection: true },
  );
}

export const PageLayout = Extension.create({
  name: "pageLayout",

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: pageLayoutKey,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, set) => {
            const spacers = tr.getMeta(pageLayoutKey) as Spacer[] | undefined;
            if (spacers) return DecorationSet.create(tr.doc, spacers.map(spacerWidget));
            return set.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations: (state) => pageLayoutKey.getState(state),
        },
      }),
    ];
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pageBreak: {
      /** Starts the following text on a new page. */
      setPageBreak: () => ReturnType;
    };
  }
}

/** A manual page break (Insert › Page break, ⌘/Ctrl + Enter), like Word's. */
export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'div[data-type="page-break"]' }];
  },

  renderHTML() {
    return ["div", { "data-type": "page-break" }];
  },

  addCommands() {
    return {
      setPageBreak:
        () =>
        ({ tr, dispatch }) => {
          if (!dispatch) return true;
          tr.deleteSelection();
          const $cursor = tr.selection.$from;

          // Page breaks sit between top-level blocks: split the block at the cursor (through any
          // list or quote it is in) and put the break between the halves.
          let at: number;
          if ($cursor.depth === 0) at = $cursor.pos;
          else if ($cursor.parentOffset === 0) at = $cursor.before(1);
          else if ($cursor.parentOffset === $cursor.parent.content.size) at = $cursor.after(1);
          else {
            tr.split($cursor.pos, $cursor.depth);
            at = $cursor.pos + $cursor.depth;
          }

          tr.insert(at, this.type.create());
          const after = at + 1;
          // The cursor goes to the start of the next page's text, adding a paragraph at the end.
          if (after >= tr.doc.content.size)
            tr.insert(after, tr.doc.type.schema.nodes.paragraph!.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1), 1)).scrollIntoView();
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return { "Mod-Enter": () => this.editor.commands.setPageBreak() };
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pageNumberField: {
      /** Inserts the number of the page the cursor is on, kept up to date as text moves. */
      insertPageNumber: (format: PageNumberFormatId) => ReturnType;
    };
  }
}

/** Marks a page number field in the editor and in its HTML; usePageLayout fills in its text. */
export const PAGE_NUMBER_FIELD_SELECTOR = 'span[data-type="page-number"]';

/**
 * A page number in the text (Insert › Page number › Current position), like Word's PAGE field.
 * The document stores only the format; the number shown depends on where the field lands.
 */
export const PageNumberField = Node.create({
  name: "pageNumber",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      format: {
        default: "plain" satisfies PageNumberFormatId,
        parseHTML: (element) => element.getAttribute("data-format") ?? "plain",
        renderHTML: (attributes: { format: string }) => ({ "data-format": attributes.format }),
      },
    };
  },

  parseHTML() {
    return [{ tag: PAGE_NUMBER_FIELD_SELECTOR }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", { ...HTMLAttributes, "data-type": "page-number" }, "#"];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("span");
      dom.dataset.type = "page-number";
      dom.dataset.format = String(node.attrs.format);
      dom.contentEditable = "false";
      dom.textContent = "#";
      // usePageLayout writes the number into the field; that isn't an edit to the document.
      return { dom, ignoreMutation: () => true };
    };
  },

  addCommands() {
    return {
      insertPageNumber:
        (format) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { format } }),
    };
  },
});
