import { useRef, useState, type ReactNode } from "react";
import {
  IconAlignCenter,
  IconAlignJustified,
  IconAlignLeft,
  IconAlignRight,
  IconBold,
  IconChevronDown,
  IconClearFormatting,
  IconCode,
  IconIndentDecrease,
  IconIndentIncrease,
  IconItalic,
  IconListCheck,
  IconReplace,
  IconSearch,
  IconStrikethrough,
  IconSubscript,
  IconSuperscript,
  IconUnderline,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "cn";

import { openFindBar } from "./find-bar";
import { PARAGRAPH_STYLES, type StyleId, type StyleOption } from "./document-presets";
import {
  RibbonGroup,
  RibbonRow,
  ShortcutKeys,
  ToolbarButton,
  ToolbarToggle,
} from "./ribbon-controls";
import { BulletPicker, NumberingPicker } from "./list-library";
import { SpacingMenu } from "./spacing-menu";
import { ColorMenu, FontFamilySelect, FontSizeInput } from "./text-controls";
import { useFormatTarget, type EditorSnapshot, type TextAlignment } from "./use-editor-snapshot";

const ALIGNMENTS = [
  { value: "left", label: "Align left", icon: IconAlignLeft, keys: ["Shift", "L"] },
  { value: "center", label: "Center", icon: IconAlignCenter, keys: ["Shift", "E"] },
  { value: "right", label: "Align right", icon: IconAlignRight, keys: ["Shift", "R"] },
  { value: "justify", label: "Justify", icon: IconAlignJustified, keys: ["Shift", "J"] },
] as const satisfies { value: TextAlignment; label: string; icon: unknown; keys: string[] }[];

/** How each gallery tile previews its style; mirrors the page CSS in editor.css. */
const STYLE_PREVIEW_CLASS: Record<StyleId, string> = {
  normal: "text-sm",
  "no-spacing": "text-sm",
  "heading-1": "text-lg font-semibold text-(--doc-heading-color)",
  "heading-2": "text-base font-semibold text-(--doc-heading-color)",
  "heading-3": "text-sm font-semibold text-(--doc-heading-color)",
  "heading-4": "text-sm font-semibold text-(--doc-heading-color)",
  "heading-5": "text-xs font-semibold text-(--doc-heading-color)",
  "heading-6": "text-xs font-semibold tracking-wide text-(--doc-heading-color) uppercase",
  title: "text-lg font-semibold",
  subtitle: "text-base text-muted-foreground",
  "subtle-emphasis": "text-sm text-muted-foreground italic",
  "intense-emphasis": "text-sm font-semibold text-(--doc-accent-color) italic",
  quote: "text-sm italic",
  "intense-quote": "text-sm text-(--doc-accent-color) italic",
  caption: "text-xs text-muted-foreground italic",
};

export function HomeTab({
  editor: documentEditor,
  snapshot: documentSnapshot,
}: {
  editor: Editor;
  snapshot: EditorSnapshot;
}) {
  const { editor, snapshot, inBand } = useFormatTarget(documentEditor, documentSnapshot);
  const chain = () => editor.chain().focus();

  return (
    <>
      <RibbonGroup label="Font">
        <RibbonRow>
          <FontFamilySelect editor={editor} value={snapshot.fontFamily} className="grow" />
          <FontSizeInput editor={editor} value={snapshot.fontSize} className="ml-1" />
          <ToolbarButton
            label="Clear formatting"
            icon={IconClearFormatting}
            shortcut={["\\"]}
            onClick={() => chain().unsetAllMarks().unsetLineHeight().run()}
          />
        </RibbonRow>
        <RibbonRow>
          <ToolbarToggle
            label="Bold"
            icon={IconBold}
            shortcut={["B"]}
            pressed={snapshot.bold}
            onPressedChange={() => chain().toggleBold().run()}
          />
          <ToolbarToggle
            label="Italic"
            icon={IconItalic}
            shortcut={["I"]}
            pressed={snapshot.italic}
            onPressedChange={() => chain().toggleItalic().run()}
          />
          <ToolbarToggle
            label="Underline"
            icon={IconUnderline}
            shortcut={["U"]}
            pressed={snapshot.underline}
            onPressedChange={() => chain().toggleUnderline().run()}
          />
          <ToolbarToggle
            label="Strikethrough"
            icon={IconStrikethrough}
            shortcut={["Shift", "S"]}
            pressed={snapshot.strike}
            onPressedChange={() => chain().toggleStrike().run()}
          />
          <ToolbarToggle
            label="Subscript"
            icon={IconSubscript}
            shortcut={[","]}
            pressed={snapshot.subscript}
            onPressedChange={() => chain().toggleSubscript().run()}
          />
          <ToolbarToggle
            label="Superscript"
            icon={IconSuperscript}
            shortcut={["."]}
            pressed={snapshot.superscript}
            onPressedChange={() => chain().toggleSuperscript().run()}
          />
          <ToolbarToggle
            label="Inline code"
            icon={IconCode}
            shortcut={["E"]}
            pressed={snapshot.code}
            onPressedChange={() => chain().toggleCode().run()}
          />
          <ColorMenu
            label="Highlight"
            kind="highlight"
            value={snapshot.highlight}
            editor={editor}
          />
          <ColorMenu label="Font color" kind="text" value={snapshot.color} editor={editor} />
        </RibbonRow>
      </RibbonGroup>

      <RibbonGroup label="Paragraph">
        <RibbonRow>
          <BlockControls disabled={inBand}>
            <BulletPicker editor={editor} value={snapshot.bullet} />
            <NumberingPicker editor={editor} value={snapshot.numbering} />
            <ToolbarToggle
              label="Checklist"
              icon={IconListCheck}
              shortcut={["Shift", "9"]}
              pressed={snapshot.taskList}
              onPressedChange={() => chain().toggleTaskList().run()}
            />
            <ToolbarButton
              label="Decrease indent"
              icon={IconIndentDecrease}
              onClick={() => chain().outdent().run()}
            />
            <ToolbarButton
              label="Increase indent"
              icon={IconIndentIncrease}
              onClick={() => chain().indent().run()}
            />
          </BlockControls>
        </RibbonRow>
        <RibbonRow>
          <ToggleGroup
            size="sm"
            spacing={0}
            value={[snapshot.alignment]}
            onValueChange={(values: string[]) => {
              const next = values[0] as TextAlignment | undefined;
              if (next) chain().setTextAlign(next).run();
            }}
          >
            {ALIGNMENTS.map(({ value, label, icon: AlignIcon, keys }) => (
              <Tooltip key={value}>
                <TooltipTrigger
                  render={
                    <ToggleGroupItem
                      value={value}
                      aria-label={label}
                      disabled={inBand && value === "justify"}
                    />
                  }
                >
                  <AlignIcon />
                </TooltipTrigger>
                <TooltipContent>
                  {label}
                  <ShortcutKeys keys={keys} />
                </TooltipContent>
              </Tooltip>
            ))}
          </ToggleGroup>
          <BlockControls disabled={inBand}>
            <SpacingMenu editor={editor} spacing={snapshot} />
          </BlockControls>
        </RibbonRow>
      </RibbonGroup>

      <RibbonGroup label="Styles" shrink>
        <BlockControls disabled={inBand}>
          <StyleGallery editor={editor} active={snapshot.style} />
        </BlockControls>
      </RibbonGroup>

      <RibbonGroup label="Editing">
        <EditingButton
          label="Find"
          icon={IconSearch}
          shortcut={["F"]}
          onClick={() => openFindBar(documentEditor, false)}
        />
        <EditingButton
          label="Replace"
          icon={IconReplace}
          shortcut={["Shift", "H"]}
          onClick={() => openFindBar(documentEditor, true)}
        />
      </RibbonGroup>
    </>
  );
}

/** Controls for whole paragraphs, turned off together in a header or footer. */
function BlockControls({ disabled, children }: { disabled: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={disabled} className="contents">
      {children}
    </fieldset>
  );
}

/** A small labelled ribbon button, like Word's Find and Replace. */
function EditingButton({
  label,
  icon: IconComponent,
  shortcut,
  onClick,
}: {
  label: string;
  icon: typeof IconSearch;
  shortcut: string[];
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            onClick={onClick}
            className="justify-start font-normal"
          />
        }
      >
        <IconComponent />
        {label}
      </TooltipTrigger>
      <TooltipContent>
        {label}
        <ShortcutKeys keys={shortcut} />
      </TooltipContent>
    </Tooltip>
  );
}

function StyleGallery({ editor, active }: { editor: Editor; active: StyleId }) {
  const [open, setOpen] = useState(false);
  // Set when a tile in the popup applies a style, so closing hands focus back to the page
  // instead of the chevron.
  const picked = useRef(false);
  // The popup spans the whole gallery, not just the chevron that opens it.
  const galleryRef = useRef<HTMLDivElement>(null);
  const apply = (style: StyleId) => editor.chain().focus().setDocumentStyle(style).run();

  return (
    <div ref={galleryRef} className="flex min-w-0 items-center gap-1.5">
      <div className="flex min-w-0 gap-1.5 overflow-hidden p-0.5">
        {PARAGRAPH_STYLES.map((style) => (
          <StyleTile
            key={style.id}
            style={style}
            active={active === style.id}
            onClick={() => apply(style.id)}
          />
        ))}
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <Button
                    variant="secondary"
                    aria-label="All styles"
                    className="h-14 w-6 shrink-0 px-0"
                  />
                }
              />
            }
          >
            <IconChevronDown />
          </TooltipTrigger>
          <TooltipContent>All styles</TooltipContent>
        </Tooltip>
        <PopoverContent
          anchor={galleryRef}
          align="start"
          sideOffset={6}
          aria-label="All styles"
          finalFocus={() => {
            if (!picked.current) return true;
            picked.current = false;
            return false;
          }}
          className="grid w-(--anchor-width) min-w-72 grid-cols-[repeat(auto-fill,minmax(--spacing(22),1fr))] gap-1.5 p-1.5"
        >
          {PARAGRAPH_STYLES.map((style) => (
            <StyleTile
              key={style.id}
              style={style}
              active={active === style.id}
              onClick={() => {
                picked.current = true;
                apply(style.id);
                setOpen(false);
              }}
              className="w-full"
            />
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** A gallery tile: the style's look ("AaBbCc") over its name. */
function StyleTile({
  style,
  active,
  onClick,
  className,
}: {
  style: StyleOption;
  active: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      variant="ghost"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-14 w-22 shrink-0 flex-col items-stretch justify-center gap-1 border-border bg-card px-2 py-1 font-normal",
        "aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:ring-2 aria-pressed:ring-primary/25",
        className,
      )}
    >
      <span
        className={cn(
          "h-6 overflow-hidden text-left leading-6 whitespace-nowrap font-(family-name:--doc-body-font)",
          STYLE_PREVIEW_CLASS[style.id],
        )}
      >
        AaBbCc
      </span>
      <span className="truncate text-center text-xs text-muted-foreground">{style.label}</span>
    </Button>
  );
}
