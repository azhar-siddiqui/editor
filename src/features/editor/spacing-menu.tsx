import { useId, useState } from "react";
import { IconChevronDown, IconLineHeight, IconRestore } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { LINE_HEIGHTS } from "./document-presets";
import type { BlockSpacing } from "./extensions";

/** Body text size, for converting line spacing between lines and px. */
const BASE_PX = 16;
const MAX_LINES = 10;
const MAX_PX = 400;

type LineUnit = "lines" | "px";

const formatLines = (value: string) => (value.includes(".") ? value : `${value}.0`);

/**
 * Line and paragraph spacing for the selected paragraphs: one-click line spacing presets, a
 * custom value in lines or exact px, and space before/after. Changes apply as you go, so the
 * page is the preview; the popover stays open for fine-tuning.
 */
export function SpacingMenu({ editor, spacing }: { editor: Editor; spacing: BlockSpacing }) {
  const beforeId = useId();
  const afterId = useId();
  const set = (next: Partial<BlockSpacing>) => editor.chain().setBlockSpacing(next).run();

  const { lineSpacing, spacingBefore, spacingAfter } = spacing;
  const unit: LineUnit = lineSpacing?.endsWith("px") ? "px" : "lines";
  const lineValue = lineSpacing ? String(Number.parseFloat(lineSpacing)) : "";
  const custom = lineSpacing !== null;
  const customised = custom || spacingBefore !== null || spacingAfter !== null;
  const preset = LINE_HEIGHTS.find((height) => height === lineSpacing);

  const setLine = (input: string, nextUnit: LineUnit = unit) => {
    const value = Number.parseFloat(input);
    if (!input.trim() || Number.isNaN(value) || value <= 0) {
      set({ lineSpacing: null });
      return;
    }
    const clamped =
      nextUnit === "px" ? Math.min(MAX_PX, Math.round(value)) : Math.min(MAX_LINES, value);
    set({ lineSpacing: nextUnit === "px" ? `${clamped}px` : String(clamped) });
  };

  // Switching units keeps the same height: 1.5 lines ↔ 24px at the body size.
  const changeUnit = (next: LineUnit) => {
    if (next === unit) return;
    const value = Number.parseFloat(lineSpacing ?? "1.5");
    const converted = next === "px" ? value * BASE_PX : value / BASE_PX;
    setLine(String(Math.round(converted * 100) / 100), next);
  };

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Line and paragraph spacing"
                  className={cn(
                    "gap-0.5 px-1.5 aria-expanded:bg-muted",
                    customised && "bg-muted text-foreground",
                  )}
                />
              }
            />
          }
        >
          <IconLineHeight className="size-4" />
          <IconChevronDown className="size-3 text-muted-foreground" />
        </TooltipTrigger>
        <TooltipContent>Line and paragraph spacing</TooltipContent>
      </Tooltip>

      <PopoverContent align="start" className="w-72 gap-3 p-3">
        <div className="grid gap-2">
          <span className="text-xs font-medium text-muted-foreground">Line spacing</span>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            value={preset ? [preset] : []}
            onValueChange={(values: string[]) => {
              const next = values[0];
              if (next) set({ lineSpacing: next });
            }}
            className="w-full"
          >
            {LINE_HEIGHTS.map((height) => (
              <ToggleGroupItem
                key={height}
                value={height}
                aria-label={`Line spacing ${formatLines(height)}`}
                className="flex-1 tabular-nums"
              >
                {formatLines(height)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <InputGroup className="h-8">
            <DraftInput
              aria-label={`Custom line spacing in ${unit}`}
              placeholder="Default"
              value={lineValue}
              onCommit={(input) => setLine(input)}
            />
            <InputGroupAddon align="inline-end">
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <InputGroupButton
                      size="xs"
                      aria-label="Line spacing unit"
                      className="gap-0.5"
                    />
                  }
                >
                  {unit}
                  <IconChevronDown className="size-3" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuRadioGroup
                    value={unit}
                    onValueChange={(next: LineUnit) => changeUnit(next)}
                  >
                    <DropdownMenuRadioItem value="lines">Multiple of lines</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="px">Exactly (px)</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </InputGroupAddon>
          </InputGroup>
        </div>

        <Separator />

        <div className="grid gap-2">
          <span className="text-xs font-medium text-muted-foreground">Paragraph spacing</span>
          <div className="grid grid-cols-2 gap-2">
            <Field className="gap-1.5">
              <FieldLabel htmlFor={beforeId} className="text-xs font-normal">
                Before
              </FieldLabel>
              <PxInput
                id={beforeId}
                value={spacingBefore}
                onCommit={(value) => set({ spacingBefore: value })}
              />
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor={afterId} className="text-xs font-normal">
                After
              </FieldLabel>
              <PxInput
                id={afterId}
                value={spacingAfter}
                onCommit={(value) => set({ spacingAfter: value })}
              />
            </Field>
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          disabled={!customised}
          onClick={() => set({ lineSpacing: null, spacingBefore: null, spacingAfter: null })}
          className="justify-start text-muted-foreground"
        >
          <IconRestore data-icon="inline-start" />
          Reset to default
        </Button>
      </PopoverContent>
    </Popover>
  );
}

/** Space before/after in px; empty means the document's default. */
function PxInput({
  id,
  value,
  onCommit,
}: {
  id: string;
  value: number | null;
  onCommit: (value: number | null) => void;
}) {
  return (
    <InputGroup className="h-8">
      <DraftInput
        id={id}
        placeholder="Auto"
        value={value === null ? "" : String(value)}
        onCommit={(input) => {
          const parsed = Number.parseFloat(input);
          onCommit(
            !input.trim() || Number.isNaN(parsed) ? null : Math.min(MAX_PX, Math.max(0, parsed)),
          );
        }}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>px</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  );
}

/**
 * A number field that edits a draft and applies it on Enter or blur (Escape reverts), so typing
 * doesn't reflow the page on every keystroke. Arrow keys step the value.
 */
function DraftInput({
  value,
  onCommit,
  ...props
}: {
  value: string;
  onCommit: (input: string) => void;
  id?: string;
  placeholder: string;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (input: string) => {
    setDraft(null);
    if (input !== value) onCommit(input);
  };

  return (
    <InputGroupInput
      {...props}
      inputMode="decimal"
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => draft !== null && commit(draft)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit(draft ?? value);
        } else if (event.key === "Escape" && draft !== null) {
          // Revert the draft without closing the popover.
          event.stopPropagation();
          setDraft(null);
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          const current = Number.parseFloat(draft ?? value) || 0;
          const step = current < 10 && (draft ?? value).includes(".") ? 0.05 : 1;
          const next = Math.max(0, current + (event.key === "ArrowUp" ? step : -step));
          commit(String(Math.round(next * 100) / 100));
        }
      }}
      className="tabular-nums"
    />
  );
}
