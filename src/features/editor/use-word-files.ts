import type { Editor } from "@tiptap/core";
import { useState } from "react";

import { toast } from "@/components/ui/toast";
import { pickFile, saveFile, toFileName, type FileType } from "@/lib/files";

import { DOCUMENT_THEMES, PARAGRAPH_SPACINGS } from "./document-presets";
import { exportDocx } from "./export-docx";
import {
  bandLinePx,
  bandOffset,
  hasDifferentFirstPage,
  hasOddEvenPages,
  marginBands,
} from "./header-footer";
import { importDocx, type ImportedDocument } from "./import-docx";
import { importPdf, PdfHasNoTextError, PdfIsLockedError } from "./import-pdf";
import { nameFromFile } from "./document-name";
import { documentTitle } from "./use-document-print";
import { useDocumentSettings } from "./use-document-settings";
import { usePageGeometry } from "./use-page-geometry";

export const WORD_FILE: FileType = {
  name: "Word document",
  extension: "docx",
  mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export const PDF_FILE: FileType = {
  name: "PDF document",
  extension: "pdf",
  mime: "application/pdf",
};

/**
 * Export to and import from Word (.docx), and import from PDF. Importing over a non-empty
 * document asks first.
 */
export function useWordFiles(editor: Editor) {
  const page = usePageGeometry();
  const settings = useDocumentSettings();
  const [busy, setBusy] = useState<"import" | "import-pdf" | "export" | null>(null);
  /** An imported file waiting for the user to confirm replacing the current document. */
  const [pending, setPending] = useState<{ name: string; doc: ImportedDocument } | null>(null);

  const load = ({ html, lossy }: ImportedDocument, name: string) => {
    editor.chain().focus().setContent(html, { emitUpdate: true }).setTextSelection(1).run();
    settings.set({ documentName: nameFromFile(name) });
    const pdf = name.toLowerCase().endsWith(".pdf");
    toast.add({
      title: `Opened “${name}”`,
      description: pdf
        ? "The text was reflowed, so the layout may differ from the PDF. Use Save as PDF when you're done."
        : lossy
          ? "Some Word formatting couldn't be carried over."
          : undefined,
      type: "success",
    });
  };

  const exportWord = async () => {
    setBusy("export");
    try {
      const theme = DOCUMENT_THEMES.find((t) => t.id === settings.themeId) ?? DOCUMENT_THEMES[0];
      const spacing =
        PARAGRAPH_SPACINGS.find((s) => s.id === settings.paragraphSpacing) ?? PARAGRAPH_SPACINGS[1];
      const title = documentTitle(editor);
      const blob = await exportDocx({
        doc: editor.getJSON(),
        title,
        ...page,
        landscape: settings.orientation === "landscape",
        headingColor: settings.accentColor ?? theme?.headingColor ?? "var(--foreground)",
        pageColor: settings.pageColor,
        textColor: settings.textColor,
        accentColor: settings.accentColor,
        watermark: settings.watermark,
        pageBorder: settings.pageBorder,
        headingFont: theme?.headingFont ?? "Calibri",
        bodyFont: theme?.bodyFont ?? "Calibri",
        paragraphSpacingEm: Number.parseFloat(spacing.value),
        headerFooter: {
          margins: marginBands(settings),
          headerOffset: bandOffset(
            settings.headerFromTopMm,
            page.marginTop,
            bandLinePx(settings, "header"),
          ),
          footerOffset: bandOffset(
            settings.footerFromBottomMm,
            page.marginBottom,
            bandLinePx(settings, "footer"),
          ),
          oddEven: hasOddEvenPages(settings),
          differentFirst: hasDifferentFirstPage(settings),
          pageNumberStyle: settings.pageNumberStyle,
          pageNumberStart: settings.pageNumberStart,
        },
      });
      const saved = await saveFile(blob, toFileName(title), WORD_FILE);
      if (saved) toast.add({ title: "Word document saved", type: "success" });
    } catch {
      toast.add({ title: "Couldn't export the Word document", type: "error" });
    } finally {
      setBusy(null);
    }
  };

  const importWord = async () => {
    const file = await pickFile(WORD_FILE);
    if (!file) return;
    setBusy("import");
    try {
      const doc = await importDocx(file);
      if (editor.isEmpty) load(doc, file.name);
      else setPending({ name: file.name, doc });
    } catch {
      toast.add({
        title: `Couldn't open “${file.name}”`,
        description: "Make sure it's a Word document (.docx). Older .doc files aren't supported.",
        type: "error",
      });
    } finally {
      setBusy(null);
    }
  };

  const importPdfFile = async () => {
    const file = await pickFile(PDF_FILE);
    if (!file) return;
    setBusy("import-pdf");
    try {
      const doc = await importPdf(file);
      if (editor.isEmpty) load(doc, file.name);
      else setPending({ name: file.name, doc });
    } catch (error) {
      // Keep the cause visible in the devtools console; the toast only says what to do.
      console.error("PDF import failed", error);
      toast.add({
        title: `Couldn't open “${file.name}”`,
        description:
          error instanceof PdfHasNoTextError
            ? "This PDF has no selectable text. It's probably a scanned image."
            : error instanceof PdfIsLockedError
              ? "This PDF is password-protected. Remove the password and try again."
              : "Make sure it's a valid PDF file.",
        type: "error",
      });
    } finally {
      setBusy(null);
    }
  };

  return {
    busy,
    exportWord,
    importWord,
    importPdf: importPdfFile,
    pendingImport: pending?.name ?? null,
    confirmImport: () => {
      if (pending) load(pending.doc, pending.name);
      setPending(null);
    },
    cancelImport: () => setPending(null),
  };
}

export type WordFiles = ReturnType<typeof useWordFiles>;
