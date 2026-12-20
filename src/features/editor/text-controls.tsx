import { IconChevronDown, IconHighlight, IconLetterA } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "cn";

import {
  DOCUMENT_FONTS,
  FONT_SIZES,
  HIGHLIGHT_COLORS,
  LINE_HEIGHTS,
  TEXT_COLORS,
  type ColorOption,
} from "./document-presets";

const DEFAULT = "default";

const FONT_ITEMS = [{ label: "Default font", value: DEFAULT }, ...DOCUMENT_FONTS];

export function FontFamilySelect({
  editor,
  value,
  className,
}: {
  editor: Editor;
  value: string | null;
  className?: string;
}) {
  return (
    <Select
      items={FONT_ITEMS}
      value={value ?? DEFAULT}
      onValueChange={(next) => {
        const chain = editor.chain().focus();
        if (!next || next === DEFAULT) chain.unsetFontFamily().run();
        else chain.setFontFamily(next).run();
      }}
    >
      <SelectTrigger aria-label="Font" size="sm" className={cn("w-40", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {FONT_ITEMS.map((font) => (
          <SelectItem key={font.value} value={font.value}>
            <span style={font.value === DEFAULT ? undefined : { fontFamily: font.value }}>
              {font.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A CSS font size ("12px", "11pt", "1.5em") in px, or null when it isn't a plain length. */
function fontSizeInPx(value: string) {
  const match = /^(\d+(?:\.\d+)?)(px|pt|r?em)?$/.exec(value.trim());
  if (!match) return null;
  const size = Number(match[1]);
  const unit = match[2];
  if (unit === "pt") return (size * 4) / 3;
  if (unit === "em" || unit === "rem") return size * 16;
  return size;
}

/** Font size in px: type a number or pick a preset. Empty means the style's own size. */
export function FontSizeInput({
  editor,
  value,
  className,
}: {
  editor: Editor;
  value: string | null;
  className?: string;
}) {
  const px = value ? fontSizeInPx(value) : null;
  const current = px === null || px === undefined ? "" : String(Math.round(px * 10) / 10);
  const [draft, setDraft] = useState<string | null>(null);

  /** Applies the typed size; `refocus` returns to the document (not on blur, which moves on). */
  const apply = (input: string, refocus: boolean) => {
    setDraft(null);
    const size = Number.parseFloat(input);
    const chain = refocus ? editor.chain().focus() : editor.chain();
    if (!input.trim() || Number.isNaN(size)) chain.unsetFontSize().run();
    else chain.setFontSize(`${Math.min(400, Math.max(1, size))}px`).run();
  };

  return (
    <InputGroup className={cn("h-7 w-28", className)}>
      <InputGroupInput
        aria-label="Font size in px"
        inputMode="decimal"
        placeholder="Auto"
        value={draft ?? current}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => draft !== null && apply(draft, false)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            apply(draft ?? current, true);
          }
          if (event.key === "Escape") setDraft(null);
        }}
        className="tabular-nums"
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>px</InputGroupText>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<InputGroupButton size="icon-xs" aria-label="Font size presets" />}
          >
            <IconChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="max-h-72 min-w-20">
            <DropdownMenuItem onClick={() => editor.chain().focus().unsetFontSize().run()}>
              Auto
            </DropdownMenuItem>
            {FONT_SIZES.map((size) => (
              <DropdownMenuItem
                key={size}
                className="tabular-nums"
                onClick={() => editor.chain().focus().setFontSize(`${size}px`).run()}
              >
                {size}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </InputGroupAddon>
    </InputGroup>
  );
}

const LINE_HEIGHT_ITEMS = [
  { label: "Default", value: DEFAULT },
  ...LINE_HEIGHTS.map((height) => ({ label: height, value: height })),
];

/** Line spacing of the selected paragraphs; a custom value from the ribbon shows as its own item. */
export function LineHeightSelect({
  editor,
  value,
  className,
}: {
  editor: Editor;
  value: string | null;
  className?: string;
}) {
  const items =
    value && !LINE_HEIGHT_ITEMS.some((item) => item.value === value)
      ? [...LINE_HEIGHT_ITEMS, { label: value, value }]
      : LINE_HEIGHT_ITEMS;

  return (
    <Select
      items={items}
      value={value ?? DEFAULT}
      onValueChange={(next) => {
        editor
          .chain()
          .focus()
          .setBlockSpacing({ lineSpacing: !next || next === DEFAULT ? null : next })
          .run();
      }}
    >
      <SelectTrigger aria-label="Line spacing" size="sm" className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value} className="tabular-nums">
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface ColorMenuProps {
  label: string;
  kind: "text" | "highlight";
  value: string | null;
  editor: Editor;
}

/** Split control for text color or highlight: the swatch bar shows the color in use. */
export function ColorMenu({ label, kind, value, editor }: ColorMenuProps) {
  const options: ColorOption[] = kind === "text" ? TEXT_COLORS : HIGHLIGHT_COLORS;
  const IconComponent = kind === "text" ? IconLetterA : IconHighlight;

  const apply = (color: string | null) => {
    const chain = editor.chain().focus();
    if (kind === "text") {
      if (color) chain.setColor(color).run();
      else chain.unsetColor().run();
    } else if (color) {
      chain.setHighlight({ color }).run();
    } else {
      chain.unsetHighlight().run();
    }
  };

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="sm" aria-label={label} className="gap-0.5 px-1.5" />
              }
            />
          }
        >
          <span className="flex flex-col items-center">
            <IconComponent className="size-4" />
            <span
              aria-hidden
              className="h-1 w-4 rounded-sm bg-foreground"
              style={value ? { background: value } : undefined}
            />
          </span>
          <IconChevronDown className="size-3 text-muted-foreground" />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{label}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => apply(null)}>
            <span aria-hidden className="size-4 rounded-sm border border-border" />
            {kind === "text" ? "Automatic" : "No highlight"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {options.map((option) => (
            <DropdownMenuItem key={option.label} onClick={() => apply(option.value)}>
              <span
                aria-hidden
                className="size-4 rounded-sm border border-border"
                style={{ background: option.value }}
              />
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
