import {
  IconArrowDown,
  IconArrowUp,
  IconChevronRight,
  IconLetterCase,
  IconSearch,
  IconBracketsContain,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useEffect, useRef } from "react";
import { create } from "zustand";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber } from "@/lib/format";

import { getSearchState } from "./find-replace";
import { ShortcutKeys, type Shortcut } from "./ribbon-controls";

interface FindBarStore {
  open: boolean;
  replaceOpen: boolean;
  query: string;
  replacement: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  /** Bumped each time the bar is asked to open, so the find box takes focus again. */
  focusRequest: number;
  show: (replace: boolean) => void;
  close: () => void;
  set: (patch: Partial<Omit<FindBarStore, "show" | "close" | "set">>) => void;
}

/** Whether the find bar is open, and what it searches for (kept while it's closed). */
export const useFindBar = create<FindBarStore>()((set) => ({
  open: false,
  replaceOpen: false,
  query: "",
  replacement: "",
  caseSensitive: false,
  wholeWord: false,
  focusRequest: 0,
  show: (replace) =>
    set((s) => ({
      open: true,
      replaceOpen: replace || s.replaceOpen,
      focusRequest: s.focusRequest + 1,
    })),
  close: () => set({ open: false }),
  set: (patch) => set(patch),
}));

/** Opens find (or find and replace), starting from the selected text like Word does. */
export function openFindBar(editor: Editor, replace: boolean) {
  const { from, to, empty } = editor.state.selection;
  const selected = empty ? "" : editor.state.doc.textBetween(from, to, " ");
  const store = useFindBar.getState();
  if (selected && !selected.includes("\n") && selected.length <= 200)
    store.set({ query: selected });
  store.show(replace);
}

/** The floating Find & Replace bar over the top right of the document. */
export function FindBar({ editor }: { editor: Editor }) {
  const open = useFindBar((s) => s.open);
  if (!open) return null;
  return <FindBarContent editor={editor} />;
}

function FindBarContent({ editor }: { editor: Editor }) {
  const { replaceOpen, query, replacement, caseSensitive, wholeWord, focusRequest, set, close } =
    useFindBar();
  const findRef = useRef<HTMLInputElement>(null);

  const { count, current } = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const search = getSearchState(e.state);
      return { count: search?.matches.length ?? 0, current: search?.current ?? -1 };
    },
  });

  useEffect(() => {
    findRef.current?.focus();
    findRef.current?.select();
  }, [focusRequest]);

  useEffect(() => {
    editor.commands.setSearch({ query, caseSensitive, wholeWord });
  }, [editor, query, caseSensitive, wholeWord]);

  // Highlights go away with the bar.
  useEffect(() => () => void editor.commands.clearSearch(), [editor]);

  const dismiss = () => {
    close();
    editor.commands.focus();
  };

  const onEscape = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    dismiss();
  };

  const noResults = query !== "" && count === 0;

  return (
    <search
      aria-label="Find and replace"
      className="absolute top-3 right-6 z-10 flex w-[min(440px,calc(100%-3rem))] flex-col gap-1.5 rounded-lg bg-popover p-1.5 text-popover-foreground shadow-sm ring-1 ring-foreground/10"
    >
      <div className="flex items-center gap-1">
        <BarButton
          label={replaceOpen ? "Hide replace" : "Show replace"}
          icon={IconChevronRight}
          shortcut={["Shift", "H"]}
          className={cn("transition-transform", replaceOpen && "rotate-90")}
          onClick={() => set({ replaceOpen: !replaceOpen })}
        />
        <InputGroup className="h-7 min-w-0 flex-1">
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupInput
            ref={findRef}
            aria-label="Find"
            aria-invalid={noResults || undefined}
            placeholder="Find in document"
            value={query}
            onChange={(event) => set({ query: event.target.value })}
            onKeyDown={(event) => {
              onEscape(event);
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (event.shiftKey) editor.commands.previousMatch();
              else editor.commands.nextMatch();
            }}
          />
          {query && (
            <InputGroupAddon align="inline-end">
              <InputGroupText
                aria-live="polite"
                className={cn("text-xs tabular-nums", noResults && "text-destructive")}
              >
                {noResults
                  ? "No results"
                  : `${formatNumber(current + 1)} of ${formatNumber(count)}`}
              </InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
        <BarToggle
          label="Match case"
          icon={IconLetterCase}
          pressed={caseSensitive}
          onPressedChange={(next) => set({ caseSensitive: next })}
        />
        <BarToggle
          label="Whole words only"
          icon={IconBracketsContain}
          pressed={wholeWord}
          onPressedChange={(next) => set({ wholeWord: next })}
        />
        <BarButton
          label="Previous match"
          icon={IconArrowUp}
          keys={["Shift", "Enter"]}
          disabled={count === 0}
          onClick={() => editor.commands.previousMatch()}
        />
        <BarButton
          label="Next match"
          icon={IconArrowDown}
          keys={["Enter"]}
          disabled={count === 0}
          onClick={() => editor.commands.nextMatch()}
        />
        <BarButton label="Close" icon={IconX} keys={["Esc"]} onClick={dismiss} />
      </div>
      {replaceOpen && (
        <div className="flex items-center gap-1 pl-8">
          <InputGroup className="h-7 min-w-0 flex-1">
            <InputGroupInput
              aria-label="Replace with"
              placeholder="Replace with"
              value={replacement}
              onChange={(event) => set({ replacement: event.target.value })}
              onKeyDown={(event) => {
                onEscape(event);
                if (event.key !== "Enter") return;
                event.preventDefault();
                editor.commands.replaceMatch(replacement);
              }}
            />
          </InputGroup>
          <Button
            variant="outline"
            size="sm"
            disabled={count === 0}
            onClick={() => editor.commands.replaceMatch(replacement)}
          >
            Replace
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={count === 0}
            onClick={() => editor.commands.replaceAllMatches(replacement)}
          >
            Replace all
          </Button>
        </div>
      )}
    </search>
  );
}

function BarButton({
  label,
  icon: IconComponent,
  shortcut,
  keys,
  disabled,
  className,
  onClick,
}: {
  label: string;
  icon: Icon;
  /** Keys after ⌘/Ctrl. */
  shortcut?: Shortcut;
  /** Plain keys, without ⌘/Ctrl. */
  keys?: string[];
  disabled?: boolean;
  className?: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        <IconComponent className={className} />
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut && <ShortcutKeys keys={shortcut} />}
        {keys?.map((key) => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

function BarToggle({
  label,
  icon: IconComponent,
  pressed,
  onPressedChange,
}: {
  label: string;
  icon: Icon;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            size="sm"
            aria-label={label}
            pressed={pressed}
            onPressedChange={onPressedChange}
          />
        }
      >
        <IconComponent />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
