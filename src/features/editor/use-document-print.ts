import type { Editor } from "@tiptap/core";
import { useCallback, useEffect, useRef } from "react";

import { toast } from "@/components/ui/toast";
import { isInDialog } from "@/lib/keyboard";

import { preparePrint, printDocument, type PrintSetup } from "./print-document";
import { bandLinePx, bandOffset, hasOddEvenPages, marginBands } from "./header-footer";
import { PAGE_NUMBER_FIELD_SELECTOR } from "./page-layout";
import {
  useDocumentSettings,
  useDocumentVariables,
  useHeaderFooter,
} from "./use-document-settings";
import { usePageGeometry } from "./use-page-geometry";

/**
 * The name for exported files: the name the user gave the document, or else its first heading
 * or line of text.
 */
export function documentTitle(editor: Editor) {
  const { documentName } = useDocumentSettings.getState();
  if (documentName.trim()) return documentName.trim();
  let title = "";
  editor.state.doc.descendants((node) => {
    if (title) return false;
    if (node.isTextblock && node.textContent.trim()) title = node.textContent.trim();
    return !title;
  });
  return title.slice(0, 80) || "Document";
}

/**
 * Print and "Save as PDF" for the document, with ⌘P / Ctrl+P. Also prepares the printout when
 * the browser's own Print menu is used.
 */
export function useDocumentPrint(editor: Editor) {
  const page = usePageGeometry();
  const variables = useDocumentVariables();
  const headerFooter = useHeaderFooter();
  const watermark = useDocumentSettings((s) => s.watermark);
  const pageBorder = useDocumentSettings((s) => s.pageBorder);
  const margins = {
    margins: marginBands(headerFooter),
    headerOffset: bandOffset(
      headerFooter.headerFromTopMm,
      page.marginTop,
      bandLinePx(headerFooter, "header"),
    ),
    footerOffset: bandOffset(
      headerFooter.footerFromBottomMm,
      page.marginBottom,
      bandLinePx(headerFooter, "footer"),
    ),
    oddEven: hasOddEvenPages(headerFooter),
    pageNumberStyle: headerFooter.pageNumberStyle,
    pageNumberStart: headerFooter.pageNumberStart,
  };
  const fieldLabels = () =>
    [...editor.view.dom.querySelectorAll(PAGE_NUMBER_FIELD_SELECTOR)].map(
      (field) => field.textContent ?? "",
    );

  // Always read the latest page setup when printing, without re-binding the listeners.
  const setup = useRef<() => PrintSetup>(() => ({
    html: editor.getHTML(),
    title: documentTitle(editor),
    ...page,
    variables,
    watermark,
    pageBorder,
    ...margins,
    fieldLabels: fieldLabels(),
  }));
  useEffect(() => {
    setup.current = () => ({
      html: editor.getHTML(),
      title: documentTitle(editor),
      ...page,
      variables,
      watermark,
      pageBorder,
      ...margins,
      fieldLabels: fieldLabels(),
    });
  });

  const print = useCallback(async (target: "printer" | "pdf") => {
    if (target === "pdf") {
      toast.add({
        title: "Choose “Save as PDF” in the print dialog",
        description: "It's in the PDF menu on macOS, or the Destination list elsewhere.",
      });
    }
    try {
      await printDocument(setup.current());
    } catch {
      toast.add({ title: "Couldn't open the print dialog", type: "error" });
    }
  }, []);

  useEffect(() => {
    const onBeforePrint = () => preparePrint(setup.current());
    const onKeyDown = (event: KeyboardEvent) => {
      if (isInDialog(event)) return;
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "p") {
        event.preventDefault();
        void print("printer");
      }
    };
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [print]);

  return print;
}
