import type { Editor } from "@tiptap/core";
import { useState } from "react";

import { toast } from "@/components/ui/toast";
import { pickFile, saveFile, toFileName, type FileType } from "@/lib/files";

import { DOCUMENT_THEMES, PARAGRAPH_SPACINGS } from "./document-presets";
import { exportDocx } from "./export-docx";
import { hasDifferentFirstPage, hasOddEvenPages, marginBands } from "./header-footer";
import { importDocx, type ImportedDocument } from "./import-docx";
import { documentTitle } from "./use-document-print";
import { useDocumentSettings, usePageGeometry } from "./use-document-settings";

export const WORD_FILE: FileType = {
  name: "Word document",
  extension: "docx",
  mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Export to and import from Word (.docx). Importing over a non-empty document asks first. */
export function useWordFiles(editor: Editor) {
  const page = usePageGeometry();
  const settings = useDocumentSettings();
  const [busy, setBusy] = useState<"import" | "export" | null>(null);
  /** An imported file waiting for the user to confirm replacing the current document. */
  const [pending, setPending] = useState<{ name: string; doc: ImportedDocument } | null>(null);

  const load = ({ html, lossy }: ImportedDocument, name: string) => {
    editor.chain().focus().setContent(html, { emitUpdate: true }).setTextSelection(1).run();
    toast.add({
      title: `Opened “${name}”`,
      description: lossy ? "Some Word formatting couldn't be carried over." : undefined,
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
        headingFont: theme?.headingFont ?? "Calibri",
        bodyFont: theme?.bodyFont ?? "Calibri",
        paragraphSpacingEm: Number.parseFloat(spacing.value),
        headerFooter: {
          margins: marginBands(settings),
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

  return {
    busy,
    exportWord,
    importWord,
    pendingImport: pending?.name ?? null,
    confirmImport: () => {
      if (pending) load(pending.doc, pending.name);
      setPending(null);
    },
    cancelImport: () => setPending(null),
  };
}

export type WordFiles = ReturnType<typeof useWordFiles>;
