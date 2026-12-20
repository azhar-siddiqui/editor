import { IconFileHorizontal, IconRectangleVertical } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

import { useRegisterCommands } from "@/hooks/use-command-registry";

import type { Orientation } from "./document-presets";
import { setOrientation } from "./page-sections";
import { useDocumentSettings } from "./use-document-settings";
import type { PageBox, PageLayout } from "./use-page-layout";

/** What an orientation change applies to, like Word's "Apply to". */
export type OrientationScope = "document" | "pages" | "onward";

export interface PageOrientation {
  /** Orientation of the page the cursor is on. */
  current: Orientation;
  /** The orientation of every page when they all match; null when the document mixes them. */
  document: Orientation | null;
  /** The selection covers more than one page ("Selected pages" rather than "This page"). */
  multiplePages: boolean;
  apply: (scope: OrientationScope, orientation: Orientation) => void;
}

/** Top-level position at (or, with `after`, just past) the block that holds `pos`. */
function topLevel(doc: ProseMirrorNode, pos: number, after = false) {
  const resolved = doc.resolve(Math.min(pos, doc.content.size));
  if (resolved.depth === 0) return pos;
  return after ? resolved.after(1) : resolved.before(1);
}

/** Where page `index` (from 0) starts; a page a block runs onto starts with that block. */
function pageStart(pages: PageBox[], index: number) {
  for (let i = index; i >= 0; i -= 1) {
    const start = pages[i]?.startPos;
    if (start !== null && start !== undefined) return start;
  }
  return 0;
}

/** Where the pages after page `index` start, or null when it is the last page. */
function nextPageStart(pages: PageBox[], index: number) {
  for (let i = index + 1; i < pages.length; i += 1) {
    const start = pages[i]?.startPos;
    if (start !== null && start !== undefined) return start;
  }
  return null;
}

/**
 * Page orientation for the whole document or for some pages, through section breaks
 * (page-sections.ts). Also lists the changes in the ⌘K palette.
 */
export function usePageOrientation(editor: Editor, layout: PageLayout): PageOrientation {
  const set = useDocumentSettings((s) => s.set);
  const { pages, currentPage, selectionPages } = layout;
  const current = pages[currentPage - 1]?.orientation ?? pages[0]?.orientation ?? "portrait";
  const document = pages.every((page) => page.orientation === pages[0]?.orientation)
    ? (pages[0]?.orientation ?? null)
    : null;

  const apply = (scope: OrientationScope, orientation: Orientation) => {
    const { state } = editor;
    const { doc } = state;
    const [firstPage, lastPage] = scope === "pages" ? selectionPages : [currentPage, currentPage];
    let from = 0;
    let to: number | null = null;
    if (scope !== "document") {
      from = topLevel(doc, pageStart(pages, firstPage - 1));
      if (scope === "pages") {
        const next = nextPageStart(pages, lastPage - 1);
        if (next !== null) {
          to = topLevel(doc, next);
          // The next page starts inside the block the change starts with (a long list or table).
          if (to <= from) to = topLevel(doc, next, true);
        }
      }
    }
    const result = setOrientation(state, useDocumentSettings.getState().orientation, {
      from,
      to,
      orientation,
    });
    editor.view.dispatch(result.tr.scrollIntoView());
    set({ orientation: result.first });
    editor.commands.focus();
  };

  useRegisterCommands("page-orientation", {
    heading: "Page layout",
    commands: [
      {
        id: "page-landscape",
        label: "Make this page landscape",
        icon: IconFileHorizontal,
        keywords: ["orientation", "wide", "section"],
        run: () => apply("pages", "landscape"),
      },
      {
        id: "page-portrait",
        label: "Make this page portrait",
        icon: IconRectangleVertical,
        keywords: ["orientation", "tall", "section"],
        run: () => apply("pages", "portrait"),
      },
      {
        id: "document-landscape",
        label: "Make all pages landscape",
        icon: IconFileHorizontal,
        keywords: ["orientation", "wide"],
        run: () => apply("document", "landscape"),
      },
      {
        id: "document-portrait",
        label: "Make all pages portrait",
        icon: IconRectangleVertical,
        keywords: ["orientation", "tall"],
        run: () => apply("document", "portrait"),
      },
    ],
  });

  return { current, document, multiplePages: selectionPages[0] !== selectionPages[1], apply };
}
