import {
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFolderOpen,
  IconPrinter,
} from "@tabler/icons-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { LargeButton, RibbonGroup, RibbonRow } from "./ribbon-controls";
import type { WordFiles } from "./use-word-files";

export function FileTab({
  onPrint,
  word,
}: {
  onPrint: (target: "printer" | "pdf") => void;
  word: WordFiles;
}) {
  return (
    <>
      <RibbonGroup label="Open">
        <RibbonRow>
          <LargeButton
            label="Open Word file"
            icon={IconFolderOpen}
            tooltip="Open a Word document (.docx) in place of this one"
            shortcut={["O"]}
            pending={word.busy === "import"}
            onClick={() => void word.importWord()}
          />
        </RibbonRow>
      </RibbonGroup>
      <RibbonGroup label="Save & export">
        <RibbonRow>
          <LargeButton
            label="Word (.docx)"
            icon={IconFileTypeDocx}
            tooltip="Save a copy as a Word document"
            pending={word.busy === "export"}
            onClick={() => void word.exportWord()}
          />
          <LargeButton
            label="Save as PDF"
            icon={IconFileTypePdf}
            tooltip="Save the document as a PDF file"
            onClick={() => onPrint("pdf")}
          />
          <LargeButton
            label="Print"
            icon={IconPrinter}
            tooltip="Print the document"
            shortcut={["P"]}
            onClick={() => onPrint("printer")}
          />
        </RibbonRow>
      </RibbonGroup>
    </>
  );
}

/** Asks before an imported Word file replaces the current document. */
export function ReplaceDocumentDialog({ word }: { word: WordFiles }) {
  return (
    <AlertDialog
      open={word.pendingImport !== null}
      onOpenChange={(open) => {
        if (!open) word.cancelImport();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Replace this document?</AlertDialogTitle>
          <AlertDialogDescription>
            “{word.pendingImport}” will replace everything on the page. Export a Word copy first to
            keep the current text. You can also undo right after opening.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={word.confirmImport}>
            Replace document
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
