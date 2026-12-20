import { IconChevronDown, IconHighlight, IconLetterA } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { useRef, useState } from "react";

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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "cn";

import {
  DOCUMENT_THEMES,
  FONT_GROUPS,
  FONT_SIZES,
  FONT_WEIGHT_NAMES,
  findFont,
  HIGHLIGHT_COLORS,
  LINE_HEIGHTS,
  TEXT_COLORS,
  type ColorOption,
  type StyleId,
} from "./document-presets";
import { useDocumentSettings } from "./use-document-settings";
import type { EditorSnapshot } from "./use-editor-snapshot";
import { useInstalledFonts } from "./use-installed-fonts";

const DEFAULT = "default";

/**
 * Font picker, grouped like Word's: bundled sans, serif and mono fonts, then the macOS fonts
 * installed here. A font a document uses that isn't listed (pasted text) still shows.
 */
export function FontFamilySelect({
  editor,
  value,
  className,
}: {
  editor: Editor;
  value: string | null;
  className?: string;
}) {
  const fonts = useInstalledFonts();
  const known = !value || fonts.some((font) => font.value === value);
  const extra = known ? [] : [{ label: value.split(",")[0]?.trim() ?? value, value }];
  const items = [{ label: "Default font", value: DEFAULT }, ...fonts, ...extra];

  return (
    <Select
      items={items}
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
        <SelectItem value={DEFAULT}>Default font</SelectItem>
        {extra.map((font) => (
          <SelectItem key={font.value} value={font.value}>
            <span style={{ fontFamily: font.value }}>{font.label}</span>
          </SelectItem>
        ))}
        {FONT_GROUPS.map((group) => {
          const inGroup = fonts.filter((font) => font.group === group.id);
          if (inGroup.length === 0) return null;
          return (
            <SelectGroup key={group.id}>
              <SelectSeparator />
              <SelectLabel>{group.label}</SelectLabel>
              {inGroup.map((font) => (
                <SelectItem key={font.value} value={font.value}>
                  <span style={{ fontFamily: font.value }}>{font.label}</span>
                </SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}

/** Weight the text has without a Style choice: headings and titles are semibold. */
function defaultWeight(style: StyleId) {
  return style.startsWith("heading-") || style === "title" ? 600 : 400;
}

/** "Bold Italic", "Light", "Italic": a face's name, as font menus show it. */
export function faceName(weight: number, italic: boolean) {
  const name = FONT_WEIGHT_NAMES[weight] ?? String(weight);
  if (!italic) return name;
  return weight === 400 ? "Italic" : `${name} Italic`;
}

const faceValue = (weight: number, italic: boolean) => `${weight}${italic ? "-italic" : ""}`;

/**
 * Font style (Light, Regular, Medium, Bold, Black, and their italics): only the faces the
 * current font has. Bold and Italic use their marks, so ⌘B and ⌘I stay in step; other weights
 * use the fontWeight attribute.
 */
export function FontStyleSelect({
  editor,
  snapshot,
  className,
}: {
  editor: Editor;
  snapshot: Pick<EditorSnapshot, "fontFamily" | "fontWeight" | "bold" | "italic" | "style">;
  className?: string;
}) {
  const themeId = useDocumentSettings((s) => s.themeId);
  const theme = DOCUMENT_THEMES.find((t) => t.id === themeId) ?? DOCUMENT_THEMES[0];
  const base = defaultWeight(snapshot.style);
  const themeFont = base === 600 ? theme?.headingFont : theme?.bodyFont;
  const font = findFont(snapshot.fontFamily ?? themeFont);
  const weights = font?.weights ?? [400, 700];
  const italics = font?.italic ?? true;

  const weight = snapshot.bold && base < 700 ? 700 : (snapshot.fontWeight ?? base);
  const allWeights = [...new Set([...weights, weight])].sort((a, b) => a - b);
  const items = allWeights.flatMap((w) =>
    [false, ...(italics || snapshot.italic ? [true] : [])].map((italic) => ({
      label: faceName(w, italic),
      value: faceValue(w, italic),
    })),
  );

  const apply = (next: string) => {
    const nextWeight = Number.parseInt(next, 10);
    const italic = next.endsWith("-italic");
    let chain = editor.chain().focus();
    if (nextWeight === 700 && base < 700) chain = chain.setBold().unsetFontWeight();
    else {
      chain = chain.unsetBold();
      chain = nextWeight === base ? chain.unsetFontWeight() : chain.setFontWeight(nextWeight);
    }
    chain = italic ? chain.setItalic() : chain.unsetItalic();
    chain.run();
  };

  return (
    <Select
      items={items}
      value={faceValue(weight, snapshot.italic)}
      onValueChange={(next: string | null) => {
        if (next) apply(next);
      }}
    >
      <SelectTrigger aria-label="Font style" size="sm" className={cn("w-32", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => {
          const italic = item.value.endsWith("-italic");
          return (
            <SelectItem key={item.value} value={item.value}>
              <span
                style={{
                  fontFamily: font?.value,
                  fontWeight: Number.parseInt(item.value, 10),
                  fontStyle: italic ? "italic" : undefined,
                }}
              >
                {item.label}
              </span>
            </SelectItem>
          );
        })}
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
  // The presets open under the whole box, not under its small arrow button.
  const groupRef = useRef<HTMLDivElement>(null);

  /** Applies the typed size; `refocus` returns to the document (not on blur, which moves on). */
  const apply = (input: string, refocus: boolean) => {
    setDraft(null);
    const size = Number.parseFloat(input);
    const chain = refocus ? editor.chain().focus() : editor.chain();
    if (!input.trim() || Number.isNaN(size)) chain.unsetFontSize().run();
    else chain.setFontSize(`${Math.min(400, Math.max(1, size))}px`).run();
  };

  return (
    <InputGroup ref={groupRef} className={cn("h-7 w-28", className)}>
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
          <DropdownMenuContent anchor={groupRef} className="min-w-(--anchor-width) p-0">
            <ScrollArea className="h-72">
              <div className="p-1">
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
              </div>
            </ScrollArea>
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
