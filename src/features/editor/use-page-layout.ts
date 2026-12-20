import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TableMap } from "@tiptap/pm/tables";
import { useEffect, useState } from "react";

import { marginText, pageNumberTokens } from "./header-footer";
import { PAGE_NUMBER_FIELD_SELECTOR, pageLayoutKey, type Spacer } from "./page-layout";
import type { PageNumberFormatId } from "./document-presets";
import { useDocumentSettings } from "./use-document-settings";

/** Gap between pages on screen, in CSS px. */
export const PAGE_GAP = 24;

/** Blocks that may be split between pages by moving their children; everything else moves whole. */
const CONTAINERS = new Set(["bulletList", "orderedList", "listItem", "blockquote"]);

interface PageLayout {
  pages: number;
  currentPage: number;
}

/**
 * Lays the document out on pages: finds blocks that would cross a page's bottom margin and asks
 * the PageLayout plugin for spacers that move them to the next page. Tables split between rows.
 * Blocks taller than a page (a huge table row, long code) stay where they are and run across.
 *
 * Positions are in "content" pixels: 0 is the first line of page 1, and page n's text area
 * starts at n × (page height + gap).
 */
export function usePageLayout(
  editor: Editor,
  page: { height: number; marginY: number },
): PageLayout {
  const [layout, setLayout] = useState<PageLayout>({ pages: 1, currentPage: 1 });

  useEffect(() => {
    const view = editor.view;
    const pitch = page.height + PAGE_GAP;
    const available = page.height - page.marginY * 2;
    let current: Spacer[] = [];
    let queued = false;

    const measure = () => {
      queued = false;
      if (view.isDestroyed) return;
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

      const spacers: Spacer[] = [];
      let shift = 0;
      let breakBefore = false;

      const place = (node: ProseMirrorNode, pos: number, columns?: number) => {
        if (node.type.name === "pageBreak") {
          breakBefore = true;
          return;
        }
        const element = view.nodeDOM(pos);
        if (!(element instanceof HTMLElement)) return;
        const { top, bottom } = natural(element);
        const height = bottom - top;
        const flowTop = top + shift;
        const pageIndex = Math.floor(flowTop / pitch);
        const pageStart = pageIndex * pitch;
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
        if (!pushed) return;

        const extra = Math.round(((pageIndex + 1) * pitch - flowTop) * 2) / 2;
        if (extra <= 0) return;
        spacers.push({ pos, height: extra, columns });
        shift += extra;
      };

      view.state.doc.forEach((node, offset) => place(node, offset));

      // Measure to the last block, not the editor: it stretches to fill the sheets, so its own
      // height would keep the page count from ever going down.
      const last = root.lastElementChild;
      const contentHeight = last ? (last.getBoundingClientRect().bottom - rootRect.top) / scale : 0;
      const pages = Math.max(1, Math.floor(Math.max(0, contentHeight - 1) / pitch) + 1);
      let currentPage = 1;
      try {
        const cursor = (view.coordsAtPos(view.state.selection.head).top - rootRect.top) / scale;
        currentPage = Math.min(pages, Math.max(1, Math.floor(cursor / pitch) + 1));
      } catch {
        // Not laid out yet.
      }
      // Page number fields in the text show the page they landed on.
      const settings = useDocumentSettings.getState();
      for (const field of root.querySelectorAll<HTMLElement>(PAGE_NUMBER_FIELD_SELECTOR)) {
        const top = (field.getBoundingClientRect().top - rootRect.top) / scale;
        const fieldPage = Math.min(pages, Math.max(1, Math.floor(top / pitch) + 1));
        const tokens = pageNumberTokens((field.dataset.format ?? "plain") as PageNumberFormatId);
        const text = marginText(tokens, fieldPage, pages, settings);
        if (field.textContent !== text) field.textContent = text;
      }

      setLayout((previous) =>
        previous.pages === pages && previous.currentPage === currentPage
          ? previous
          : { pages, currentPage },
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

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(view.dom);
    editor.on("update", schedule);
    editor.on("selectionUpdate", schedule);
    // Number style and start (Format page numbers…) change what the fields show.
    const unsubscribe = useDocumentSettings.subscribe(schedule);
    void document.fonts.ready.then(schedule);
    return () => {
      observer.disconnect();
      unsubscribe();
      editor.off("update", schedule);
      editor.off("selectionUpdate", schedule);
      // Fresh layout next time (e.g. after the page size changes).
      if (!view.isDestroyed) {
        view.dispatch(view.state.tr.setMeta(pageLayoutKey, []).setMeta("addToHistory", false));
      }
    };
  }, [editor, page.height, page.marginY]);

  return layout;
}
