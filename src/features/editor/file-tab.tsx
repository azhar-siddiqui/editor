import {
  IconChevronDown,
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFileImport,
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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";

import { ShortcutKeys } from "./ribbon-controls";
import type { WordFiles } from "./use-word-files";

/** The File menu: open, export and print. Sits before the ribbon tabs as a dropdown. */
export function FileMenu({
  onPrint,
  word,
}: {
  onPrint: (target: "printer" | "pdf") => void;
  word: WordFiles;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className="font-medium" />}>
        File
        <IconChevronDown data-icon="inline-end" className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={word.busy === "import"}
            onClick={() => void word.importWord()}
          >
            {word.busy === "import" ? <Spinner /> : <IconFolderOpen />}
            Open Word file…
            <DropdownMenuShortcut>
              <ShortcutKeys keys={["O"]} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={word.busy === "import-pdf"}
            onClick={() => void word.importPdf()}
          >
            {word.busy === "import-pdf" ? <Spinner /> : <IconFileImport />}
            Open PDF…
            <DropdownMenuShortcut>
              <ShortcutKeys keys={["Shift", "O"]} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Save & export</DropdownMenuLabel>
          <DropdownMenuItem
            disabled={word.busy === "export"}
            onClick={() => void word.exportWord()}
          >
            {word.busy === "export" ? <Spinner /> : <IconFileTypeDocx />}
            Word (.docx)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onPrint("pdf")}>
            <IconFileTypePdf />
            Save as PDF
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onPrint("printer")}>
          <IconPrinter />
          Print…
          <DropdownMenuShortcut>
            <ShortcutKeys keys={["P"]} />
          </DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
