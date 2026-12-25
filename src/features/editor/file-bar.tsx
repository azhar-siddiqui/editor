import {
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFileImport,
  IconFolderOpen,
  IconPrinter,
  type Icon,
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
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { ShortcutKeys, type Shortcut } from "./ribbon-controls";
import type { WordFiles } from "./use-word-files";

/** Open, export and print. Sits under the ribbon, so it stays visible on every tab. */
export function FileBar({
  onPrint,
  word,
}: {
  onPrint: (target: "printer" | "pdf") => void;
  word: WordFiles;
}) {
  return (
    <fieldset
      aria-label="File"
      className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border bg-background px-3 py-1 select-none"
    >
      <FileButton
        label="Open Word"
        tooltip="Open a Word file"
        icon={IconFolderOpen}
        shortcut={["O"]}
        pending={word.busy === "import"}
        onClick={() => void word.importWord()}
      />
      <FileButton
        label="Open PDF"
        tooltip="Open a PDF as editable text"
        icon={IconFileImport}
        shortcut={["Shift", "O"]}
        pending={word.busy === "import-pdf"}
        onClick={() => void word.importPdf()}
      />
      <Separator orientation="vertical" className="mx-1 my-1" />
      <FileButton
        label="Export Word"
        tooltip="Export to Word (.docx)"
        icon={IconFileTypeDocx}
        pending={word.busy === "export"}
        onClick={() => void word.exportWord()}
      />
      <FileButton
        label="Save as PDF"
        tooltip="Save the document as a PDF"
        icon={IconFileTypePdf}
        onClick={() => onPrint("pdf")}
      />
      <Separator orientation="vertical" className="mx-1 my-1" />
      <FileButton
        label="Print"
        tooltip="Print the document"
        icon={IconPrinter}
        shortcut={["P"]}
        onClick={() => onPrint("printer")}
      />
    </fieldset>
  );
}

function FileButton({
  label,
  tooltip,
  icon: IconComponent,
  shortcut,
  pending,
  onClick,
}: {
  label: string;
  tooltip: string;
  icon: Icon;
  shortcut?: Shortcut;
  /** Shows a spinner in place of the icon and disables the button while work runs. */
  pending?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="ghost" size="sm" disabled={pending} onClick={onClick} />}
      >
        {pending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <IconComponent data-icon="inline-start" />
        )}
        {label}
      </TooltipTrigger>
      <TooltipContent>
        {tooltip}
        {shortcut && <ShortcutKeys keys={shortcut} />}
      </TooltipContent>
    </Tooltip>
  );
}

/** Asks before an imported Word or PDF file replaces the current document. */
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
