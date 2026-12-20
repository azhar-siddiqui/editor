import { useRef, useState, type ReactNode } from "react";
import { IconChevronDown, IconList, IconListNumbers, type Icon } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import {
  BULLET_FORMATS,
  NUMBERING_FORMATS,
  type BulletId,
  type NumberingId,
  type NumberingOption,
} from "./document-presets";
import { ToolbarToggle, type Shortcut } from "./ribbon-controls";

const LEVEL_INDENT_CLASS = ["", "pl-4", "pl-8"] as const;

/** The bulleted-list button with its bullet library (•, ○, ■, ◆, ➢, ✓, –). */
export function BulletPicker({ editor, value }: { editor: Editor; value: BulletId | null }) {
  return (
    <ListLibrary
      label="Bulleted list"
      libraryLabel="Bullet library"
      icon={IconList}
      shortcut={["Shift", "8"]}
      value={value}
      onToggle={() => editor.chain().focus().toggleBulletList().run()}
      onApply={(bullet) => editor.chain().focus().setBullet(bullet).run()}
      tileClassName="size-14"
      gridClassName="grid-cols-4"
      options={BULLET_FORMATS.map((bullet) => ({
        id: bullet.id,
        label: bullet.label,
        preview: <span className="text-2xl leading-none">{bullet.symbol}</span>,
      }))}
    />
  );
}

/** The numbered-list button with its numbering library (1. a. i., legal, articles, …). */
export function NumberingPicker({ editor, value }: { editor: Editor; value: NumberingId | null }) {
  return (
    <ListLibrary
      label="Numbered list"
      libraryLabel="Numbering library"
      icon={IconListNumbers}
      shortcut={["Shift", "7"]}
      value={value}
      onToggle={() => editor.chain().focus().toggleOrderedList().run()}
      onApply={(format) => editor.chain().focus().setNumbering(format).run()}
      tileClassName="size-28 items-stretch p-2.5"
      gridClassName="grid-cols-3"
      options={NUMBERING_FORMATS.map((format) => ({
        id: format.id,
        label: format.label,
        preview: <NumberingSample sample={format.sample} />,
      }))}
    />
  );
}

interface LibraryOption<Id extends string> {
  id: Id;
  label: string;
  preview: ReactNode;
}

/**
 * A list toggle with a chevron that opens its library: a grid of tiles, "None" first, with the
 * hovered tile's name underneath. Picking a tile applies it and returns focus to the page.
 */
function ListLibrary<Id extends string>({
  label,
  libraryLabel,
  icon,
  shortcut,
  value,
  onToggle,
  onApply,
  options,
  tileClassName,
  gridClassName,
}: {
  label: string;
  libraryLabel: string;
  icon: Icon;
  shortcut: Shortcut;
  value: Id | null;
  onToggle: () => void;
  onApply: (id: Id | null) => void;
  options: LibraryOption<Id>[];
  tileClassName: string;
  gridClassName: string;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  // Set when a tile is picked, so closing hands focus back to the page.
  const picked = useRef(false);

  const apply = (id: Id | null) => {
    picked.current = true;
    onApply(id);
    setOpen(false);
  };
  const activeLabel = options.find((option) => option.id === value)?.label ?? "None";

  return (
    <div className="flex items-center">
      <ToolbarToggle
        label={label}
        icon={icon}
        shortcut={shortcut}
        pressed={value !== null}
        onPressedChange={onToggle}
      />
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setHovered(null);
        }}
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={libraryLabel}
                    className="w-4 px-0 text-muted-foreground aria-expanded:bg-muted aria-expanded:text-foreground"
                  />
                }
              />
            }
          >
            <IconChevronDown className="size-3" />
          </TooltipTrigger>
          <TooltipContent>{libraryLabel}</TooltipContent>
        </Tooltip>
        <PopoverContent
          align="start"
          aria-label={libraryLabel}
          finalFocus={() => {
            if (!picked.current) return true;
            picked.current = false;
            return false;
          }}
          className="w-auto gap-2 p-2"
        >
          <div className={cn("grid gap-2", gridClassName)}>
            <LibraryTile
              label="None"
              active={value === null}
              onClick={() => apply(null)}
              onHover={setHovered}
              className={tileClassName}
            >
              <span className="m-auto text-sm">None</span>
            </LibraryTile>
            {options.map((option) => (
              <LibraryTile
                key={option.id}
                label={option.label}
                active={value === option.id}
                onClick={() => apply(option.id)}
                onHover={setHovered}
                className={tileClassName}
              >
                {option.preview}
              </LibraryTile>
            ))}
          </div>
          <p aria-hidden className="max-w-full truncate px-1 text-xs text-muted-foreground">
            {hovered ?? activeLabel}
          </p>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function LibraryTile({
  label,
  active,
  onClick,
  onHover,
  className,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  onHover: (label: string | null) => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <Button
      variant="outline"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => onHover(label)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(label)}
      onBlur={() => onHover(null)}
      className={cn(
        "flex-col justify-center gap-1.5 bg-card p-1 font-normal",
        "aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:ring-2 aria-pressed:ring-primary/25",
        className,
      )}
    >
      {children}
    </Button>
  );
}

/** A short outline drawn with the scheme's markers and a rule for each line of text. */
function NumberingSample({ sample }: { sample: NumberingOption["sample"] }) {
  return (
    <span aria-hidden className="flex flex-col gap-1.5">
      {sample.map(([level, marker], i) => (
        <span
          // The sample is fixed, so its order is its identity.
          // oxlint-disable-next-line react/no-array-index-key
          key={i}
          className={cn("flex items-center gap-1 text-xs leading-none", LEVEL_INDENT_CLASS[level])}
        >
          <span className="shrink-0 tabular-nums">{marker}</span>
          <span className="h-px min-w-2 flex-1 bg-muted-foreground/60" />
        </span>
      ))}
    </span>
  );
}
