import { Extension, Node } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import type { Orientation, PageNumberFormatId } from "./document-presets";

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

/**
 * How wide each section's text is. The editor is as wide as the widest page; blocks in a
 * narrower section (portrait pages among landscape ones) are inset on both sides by `inset`.
 */
export interface SectionGeometry {
  /** The first section's orientation (the document setting). */
  first: Orientation;
  inset: Record<Orientation, number>;
}

interface PageLayoutState {
  spacers: DecorationSet;
  insets: DecorationSet;
  geometry: SectionGeometry | null;
}

export const pageLayoutKey = new PluginKey<PageLayoutState>("pageLayout");

/** Transaction meta that sends the section geometry to the plugin. */
export const SECTION_GEOMETRY_META = "sectionGeometry";

/** Transaction meta that asks for a new layout when blocks changed size but the text didn't. */
export const RELAYOUT_META = "relayout";

function insetDecorations(doc: ProseMirrorNode, geometry: SectionGeometry | null) {
  if (!geometry || (geometry.inset.portrait === 0 && geometry.inset.landscape === 0))
    return DecorationSet.empty;
  const decorations: Decoration[] = [];
  let orientation = geometry.first;
  doc.forEach((node, pos) => {
    if (node.type.name === "pageBreak") return;
    // A section break shows its label under the text above it, so it keeps that section's inset.
    const inset = geometry.inset[orientation];
    if (node.type.name === "sectionBreak") orientation = node.attrs.orientation as Orientation;
    if (inset === 0) return;
    // A non-inherited variable (editor.css): it moves only the top-level block.
    decorations.push(
      Decoration.node(pos, pos + node.nodeSize, { style: `--section-inset: ${inset}px` }),
    );
  });
  return DecorationSet.create(doc, decorations);
}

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
      new Plugin<PageLayoutState>({
        key: pageLayoutKey,
        state: {
          init: () => ({
            spacers: DecorationSet.empty,
            insets: DecorationSet.empty,
            geometry: null,
          }),
          apply: (tr, previous) => {
            const spacerMeta = tr.getMeta(pageLayoutKey) as Spacer[] | undefined;
            const spacers = spacerMeta
              ? DecorationSet.create(tr.doc, spacerMeta.map(spacerWidget))
              : previous.spacers.map(tr.mapping, tr.doc);
            // null resets the geometry (the layout hook is going away).
            const geometryMeta = tr.getMeta(SECTION_GEOMETRY_META) as
              | SectionGeometry
              | null
              | undefined;
            const geometry = geometryMeta === undefined ? previous.geometry : geometryMeta;
            const insets =
              geometry !== previous.geometry || tr.docChanged
                ? insetDecorations(tr.doc, geometry)
                : previous.insets;
            return { spacers, insets, geometry };
          },
        },
        props: {
          decorations: (state) => {
            const { spacers, insets } = pageLayoutKey.getState(state)!;
            return insets === DecorationSet.empty ? spacers : spacers.add(state.doc, insets.find());
          },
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

/**
 * A section break (Layout › Orientation › This page / From this page on): starts a new page,
 * and the pages from here to the next section break have this orientation. Made and removed by
 * setOrientation (page-sections.ts), which keeps one only where the orientation changes.
 */
export const SectionBreak = Node.create({
  name: "sectionBreak",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      orientation: {
        default: "landscape" satisfies Orientation,
        parseHTML: (element) =>
          element.getAttribute("data-orientation") === "portrait" ? "portrait" : "landscape",
        renderHTML: (attributes: { orientation: string }) => ({
          "data-orientation": attributes.orientation,
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="section-break"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { ...HTMLAttributes, "data-type": "section-break" }];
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
