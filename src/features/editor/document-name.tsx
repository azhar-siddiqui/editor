import { IconPencil } from "@tabler/icons-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useRegisterCommands } from "@/hooks/use-command-registry";

import { useDocumentSettings } from "./use-document-settings";

export const UNTITLED = "Untitled document";
const MAX_LENGTH = 80;

/** Turns an opened file's name into a document name: "Report v2.pdf" → "Report v2". */
export function nameFromFile(fileName: string) {
  return fileName
    .replace(/\.[^./\\]+$/, "")
    .trim()
    .slice(0, MAX_LENGTH);
}

/**
 * The document's name in the title bar. Click (or "Rename document" in ⌘K) to edit it in place:
 * Enter or clicking away saves, Escape cancels, and an empty name goes back to untitled.
 */
export function DocumentName() {
  const name = useDocumentSettings((s) => s.documentName);
  const set = useDocumentSettings((s) => s.set);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  /** Escape closes the field without saving; blur then mustn't save either. */
  const cancelled = useRef(false);

  const startEditing = () => {
    cancelled.current = false;
    setDraft(name);
    setEditing(true);
  };
  const commit = () => {
    if (!cancelled.current) set({ documentName: draft.trim().slice(0, MAX_LENGTH) });
    setEditing(false);
  };

  useRegisterCommands("document-name", {
    heading: "Document",
    commands: [
      {
        id: "document-rename",
        label: "Rename document",
        icon: IconPencil,
        keywords: ["title", "file name"],
        run: startEditing,
      },
    ],
  });

  if (editing) {
    return (
      <Input
        // Opened by the user's click or command, so taking focus is expected.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        aria-label="Document name"
        value={draft}
        placeholder={UNTITLED}
        maxLength={MAX_LENGTH}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          else if (event.key === "Escape") {
            event.preventDefault();
            cancelled.current = true;
            event.currentTarget.blur();
          }
        }}
        className="h-7 w-56 min-w-0"
      />
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            onClick={startEditing}
            aria-label={`Rename document: ${name || UNTITLED}`}
            className="min-w-0 px-1.5 text-sm font-normal text-muted-foreground"
          />
        }
      >
        <span className="truncate">{name || UNTITLED}</span>
      </TooltipTrigger>
      <TooltipContent>Rename document</TooltipContent>
    </Tooltip>
  );
}
