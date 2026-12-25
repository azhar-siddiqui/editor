import type { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TableMap } from "@tiptap/pm/tables";
import { useEffect, useState } from "react";

import type { Orientation, PageNumberFormatId } from "./document-presets";
import { marginText, pageNumberTokens } from "./header-footer";
import {
  PAGE_NUMBER_FIELD_SELECTOR,
  RELAYOUT_META,
  SECTION_GEOMETRY_META,
  pageLayoutKey,
  type SectionGeometry,
  type Spacer,
} from "./page-layout";
import { orientationsOf } from "./page-sections";
import { useDocumentSettings } from "./use-document-settings";
import type { PageGeometry } from "./use-page-geometry";

/** Gap between pages on screen, in CSS px. */
export const PAGE_GAP = 24;

/** Blocks that may be split between pages by moving their children; everything else moves whole. */
const CONTAINERS = new Set(["bulletList", "orderedList", "listItem", "blockquote"]);

/** One sheet on screen. */
export interface PageBox {
  /** Where the sheet starts, in content pixels (see usePageLayout). */
  top: number;
  width: number;
  height: number;
  orientation: Orientation;
  /** Document position of the first block laid out on the page; null if a block runs onto it. */
  startPos: number | null;
}

export interface PageLayout {
  pages: PageBox[];
  /** Page the cursor is on, from 1. */
  currentPage: number;
  /** First and last page the selection touches, from 1. */
  selectionPages: [number, number];
  /** Width of the widest page: the editor's width. */
  width: number;
}

/** Index (from 0) of the page a content y position is on; gaps belong to the page above. */
export function pageIndexAt(pages: PageBox[], y: number) {
  let index = 0;
  pages.forEach((page, i) => {
    if (page.top <= y + 0.5) index = i;
  });
  return index;
}

/**
 * Lays the document out on pages: finds blocks that would cross a page's bottom margin and asks
 * the PageLayout plugin for spacers that move them to the next page. Tables split between rows.
 * Blocks taller than a page (a huge table row, long code) stay where they are and run across.
 * Section breaks start a new page in their orientation, so pages can differ in size.
 *
 * Positions are in "content" pixels: 0 is the first line of page 1, and each page's text area
 * starts at its `top`. Sheets are stacked with PAGE_GAP between them.
 */
export function usePageLayout(editor: Editor, page: PageGeometry): PageLayout {
  const [layout, setLayout] = useState<PageLayout>({
    pages: [
      { top: 0, ...page.sizes[page.orientation], orientation: page.orientation, startPos: 0 },
    ],
    currentPage: 1,
    selectionPages: [1, 1],
    width: page.width,
  });
  const { orientation: first, marginTop, marginBottom } = page;
  const { width: portraitWidth, height: portraitHeight } = page.sizes.portrait;

  useEffect(() => {
    const view = editor.view;
    const sizes: Record<Orientation, { width: number; height: number }> = {
      portrait: { width: portraitWidth, height: portraitHeight },
      landscape: { width: portraitHeight, height: portraitWidth },
    };
    let current: Spacer[] = [];
    let geometry: SectionGeometry | null = null;
    let queued = false;

    /** Tells the plugin how far to inset each orientation's text; returns the editor width. */
    const applyGeometry = () => {
      const used = orientationsOf(view.state.doc, first);
      const width = Math.max(...[...used].map((o) => sizes[o].width));
      const next: SectionGeometry = {
        first,
        inset: {
          portrait: (width - sizes.portrait.width) / 2,
          landscape: Math.max(0, (width - sizes.landscape.width) / 2),
        },
      };
      if (
        geometry?.first !== next.first ||
        geometry.inset.portrait !== next.inset.portrait ||
        geometry.inset.landscape !== next.inset.landscape
      ) {
        geometry = next;
        view.dispatch(
          view.state.tr.setMeta(SECTION_GEOMETRY_META, next).setMeta("addToHistory", false),
        );
      }
      return width;
    };

    const measure = () => {
      queued = false;
      if (view.isDestroyed) return;
      const width = applyGeometry();
      const root = view.dom;
      const rootRect = root.getBoundingClientRect();
      // Undo the zoom transform: measure in unscaled CSS pixels.
      const scale = root.offsetWidth ? rootRect.width / root.offsetWidth : 1;
      const spacerTops = [...root.querySelectorAll<HTMLElement>(":scope .page-spacer")].map(
        (element) => ({
          top: (element.getBoundingClientRect().top - rootRect.top) / scale,
          height: element.offsetHeight,
        }),
      );
      /** Where the element would be without any of the current spacers. */
      const natural = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect();
        const top = (rect.top - rootRect.top) / scale;
        const pushed = spacerTops.reduce((sum, s) => (s.top < top - 0.5 ? sum + s.height : sum), 0);
        return { top: top - pushed, bottom: top - pushed + rect.height / scale };
      };

      const pages: PageBox[] = [];
      let orientation = first;
      const addPage = (pageOrientation: Orientation) => {
        const previous = pages[pages.length - 1];
        const top = previous ? previous.top + previous.height + PAGE_GAP : 0;
        pages.push({
          top,
          ...sizes[pageOrientation],
          orientation: pageOrientation,
          startPos: null,
        });
      };
      /** The page at y, adding pages in the current orientation as text runs onto them. */
      const pageAt = (y: number) => {
        if (pages.length === 0) addPage(orientation);
        for (;;) {
          const last = pages[pages.length - 1]!;
          if (y < last.top + last.height + PAGE_GAP) break;
          addPage(orientation);
        }
        return pageIndexAt(pages, y);
      };

      const spacers: Spacer[] = [];
      let shift = 0;
      let breakBefore = false;
      /** Orientation of the section a section break just started. */
      let pending: Orientation | null = null;

      const place = (node: ProseMirrorNode, pos: number, columns?: number) => {
        if (node.type.name === "pageBreak" || node.type.name === "sectionBreak") {
          breakBefore = true;
          if (node.type.name === "sectionBreak") pending = node.attrs.orientation as Orientation;
          return;
        }
        const element = view.nodeDOM(pos);
        if (!(element instanceof HTMLElement)) return;
        const { top, bottom } = natural(element);
        const height = bottom - top;
        const flowTop = top + shift;
        const index = pageAt(flowTop);
        const sheet = pages[index]!;
        const available = sheet.height - marginTop - marginBottom;
        const pageStart = sheet.top;
        const pageEnd = pageStart + available;

        // Tables break between rows wherever they cross the page end (Google Docs and Word
        // do the same); a page break before the table moves its first row.
        const splits =
          node.type.name === "table"
            ? breakBefore || flowTop + height > pageEnd
            : !breakBefore && height > available && CONTAINERS.has(node.type.name);
        if (splits) {
          const tableColumns = node.type.name === "table" ? TableMap.get(node).width : undefined;
          node.forEach((child, offset) => place(child, pos + 1 + offset, tableColumns));
          return;
        }

        const atPageStart = flowTop <= pageStart + 0.5;
        const pushed = breakBefore
          ? !atPageStart
          : flowTop >= pageEnd ||
            (flowTop + height > pageEnd && height <= available && !atPageStart);
        breakBefore = false;

        if (!pushed) {
          // A section break that already sits at a page start turns that page.
          if (pending && atPageStart && index === pages.length - 1) {
            orientation = pending;
            pages[index] = { ...sheet, ...sizes[pending], orientation: pending };
          }
          pending = null;
          pages[index]!.startPos ??= pos;
          return;
        }

        if (pending) orientation = pending;
        pending = null;
        pages.length = index + 1;
        addPage(orientation);
        const next = pages[index + 1]!;
        next.startPos = pos;
        const extra = Math.round((next.top - flowTop) * 2) / 2;
        if (extra <= 0) return;
        spacers.push({ pos, height: extra, columns });
        shift += extra;
      };

      view.state.doc.forEach((node, offset) => place(node, offset));

      // Measure to the last block, not the editor: it stretches to fill the sheets, so its own
      // height would keep the page count from ever going down.
      const last = root.lastElementChild;
      const contentHeight = last ? (last.getBoundingClientRect().bottom - rootRect.top) / scale : 0;
      pageAt(Math.max(0, contentHeight - 1));
      if (pages[0]) pages[0].startPos ??= 0;

      const pageOf = (pos: number) => {
        try {
          const y = (view.coordsAtPos(pos).top - rootRect.top) / scale;
          return pageIndexAt(pages, y) + 1;
        } catch {
          return 1; // Not laid out yet.
        }
      };
      const { head, from, to } = view.state.selection;
      const next: PageLayout = {
        pages,
        currentPage: pageOf(head),
        selectionPages: [pageOf(from), pageOf(to)],
        width,
      };

      // Page number fields in the text show the page they landed on.
      const settings = useDocumentSettings.getState();
      for (const field of root.querySelectorAll<HTMLElement>(PAGE_NUMBER_FIELD_SELECTOR)) {
        const top = (field.getBoundingClientRect().top - rootRect.top) / scale;
        const tokens = pageNumberTokens((field.dataset.format ?? "plain") as PageNumberFormatId);
        const text = marginText(tokens, pageIndexAt(pages, top) + 1, pages.length, settings);
        if (field.textContent !== text) field.textContent = text;
      }

      setLayout((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );

      const same =
        spacers.length === current.length &&
        spacers.every(
          (s, i) =>
            s.pos === current[i]?.pos &&
            s.height === current[i]?.height &&
            s.columns === current[i]?.columns,
        );
      if (same) return;
      current = spacers;
      view.dispatch(view.state.tr.setMeta(pageLayoutKey, spacers).setMeta("addToHistory", false));
    };

    // Measure after the DOM has updated but before the browser paints.
    const schedule = () => {
      if (queued) return;
      queued = true;
      queueMicrotask(measure);
    };

    const onTransaction = ({ transaction }: { transaction: Transaction }) => {
      if (transaction.getMeta(RELAYOUT_META)) schedule();
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(view.dom);
    editor.on("update", schedule);
    editor.on("selectionUpdate", schedule);
    editor.on("transaction", onTransaction);
    // Number style and start (Format page numbers…) change what the fields show.
    const unsubscribe = useDocumentSettings.subscribe(schedule);
    void document.fonts.ready.then(schedule);
    return () => {
      observer.disconnect();
      unsubscribe();
      editor.off("update", schedule);
      editor.off("selectionUpdate", schedule);
      editor.off("transaction", onTransaction);
      // Fresh layout next time (e.g. after the page size changes).
      if (!view.isDestroyed) {
        view.dispatch(
          view.state.tr
            .setMeta(pageLayoutKey, [])
            .setMeta(SECTION_GEOMETRY_META, null)
            .setMeta("addToHistory", false),
        );
      }
    };
  }, [editor, first, marginTop, marginBottom, portraitWidth, portraitHeight]);

  return layout;
}
