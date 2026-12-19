import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";

interface PageCount {
  pages: number;
  currentPage: number;
}

/**
 * Estimates how many pages the document fills and which page the cursor is on, from the height
 * of the text and the printable height of one page. Content isn't split into real pages.
 */
export function usePageCount(editor: Editor, printableHeight: number, zoom: number): PageCount {
  const [count, setCount] = useState<PageCount>({ pages: 1, currentPage: 1 });

  useEffect(() => {
    const element = editor.view.dom;

    const measure = () => {
      const pages = Math.max(1, Math.ceil(element.offsetHeight / printableHeight));
      let currentPage = 1;
      try {
        const cursorTop = editor.view.coordsAtPos(editor.state.selection.head).top;
        const offset = (cursorTop - element.getBoundingClientRect().top) / zoom;
        currentPage = Math.min(pages, Math.max(1, Math.floor(offset / printableHeight) + 1));
      } catch {
        // The view isn't laid out yet: keep page 1.
      }
      setCount((previous) =>
        previous.pages === pages && previous.currentPage === currentPage
          ? previous
          : { pages, currentPage },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    editor.on("selectionUpdate", measure);
    return () => {
      observer.disconnect();
      editor.off("selectionUpdate", measure);
    };
  }, [editor, printableHeight, zoom]);

  return count;
}
