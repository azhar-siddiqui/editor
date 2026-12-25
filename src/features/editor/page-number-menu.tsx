import { IconNumbers } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { cn } from "cn";
import { useId, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useTooltipTitle } from "@/hooks/use-user-settings";

import {
  PAGE_NUMBER_ALIGNS,
  PAGE_NUMBER_FORMATS,
  PAGE_NUMBER_STYLES,
  type PageNumberAlignId,
  type PageNumberStyleId,
} from "./document-presets";
import { marginText, pageNumberTokens } from "./header-footer";
import { MENU_TRIGGER_CLASS, MenuTriggerFace } from "./ribbon-controls";
import { useDocumentSettings } from "./use-document-settings";

type Edge = "top" | "bottom";

const MARK_SIDE_CLASS = {
  left: "left-0.5",
  center: "left-1/2 -translate-x-1/2",
  right: "right-0.5",
} as const;

/** A tiny page with a mark where the number goes. */
function PageThumb({ edge, side }: { edge: Edge; side: keyof typeof MARK_SIDE_CLASS }) {
  return (
    <span className="relative h-5 w-4 shrink-0 rounded-sm border border-border bg-card">
      <span
        className={cn(
          "absolute h-0.5 w-1.5 rounded-full bg-primary",
          edge === "top" ? "top-1" : "bottom-1",
          MARK_SIDE_CLASS[side],
        )}
      />
    </span>
  );
}

/** Preview of a position; "outside" shows an even and an odd page side by side. */
function PositionPreview({ edge, align }: { edge: Edge; align: PageNumberAlignId }) {
  return (
    <span aria-hidden className="flex w-9 shrink-0 justify-center gap-0.5">
      {align === "outside" ? (
        <>
          <PageThumb edge={edge} side="left" />
          <PageThumb edge={edge} side="right" />
        </>
      ) : (
        <PageThumb edge={edge} side={align} />
      )}
    </span>
  );
}

/** Top of page / Bottom of page: every format × position, the current one checked. */
function PositionChoices({ edge }: { edge: Edge }) {
  const position = useDocumentSettings((s) => s.pageNumbers);
  const numberFormat = useDocumentSettings((s) => s.pageNumberFormat);
  const set = useDocumentSettings((s) => s.set);
  const [currentEdge, currentAlign] = position.split("-");

  return PAGE_NUMBER_FORMATS.map((format, index) => (
    <DropdownMenuGroup key={format.id}>
      {index > 0 && <DropdownMenuSeparator />}
      <DropdownMenuLabel>{format.label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={currentEdge === edge && numberFormat === format.id ? currentAlign : ""}
        onValueChange={(align: PageNumberAlignId) =>
          set({ pageNumbers: `${edge}-${align}`, pageNumberFormat: format.id })
        }
      >
        {PAGE_NUMBER_ALIGNS.map((align) => (
          <DropdownMenuRadioItem key={align.id} value={align.id} className="gap-3" closeOnClick>
            <PositionPreview edge={edge} align={align.id} />
            <span className="flex flex-col">
              {align.label}
              {"detail" in align && (
                <span className="text-xs text-muted-foreground">{align.detail}</span>
              )}
            </span>
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  ));
}

/**
 * Insert › Page number, like Word's: a number at the top or bottom of every page, or a field at
 * the cursor; whether the first page is numbered; the number style and start; and removal.
 */
export function PageNumberMenu({ editor }: { editor: Editor }) {
  const tooltipTitle = useTooltipTitle();
  const position = useDocumentSettings((s) => s.pageNumbers);
  const numberFirstPage = useDocumentSettings((s) => s.numberFirstPage);
  const style = useDocumentSettings((s) => s.pageNumberStyle);
  const start = useDocumentSettings((s) => s.pageNumberStart);
  const set = useDocumentSettings((s) => s.set);
  const [formatOpen, setFormatOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              title={tooltipTitle("Number the pages")}
              aria-pressed={position !== "none"}
              className={MENU_TRIGGER_CLASS}
            />
          }
        >
          <MenuTriggerFace icon={<IconNumbers />} label="Page number" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {(["top", "bottom"] as const).map((edge) => (
            <DropdownMenuSub key={edge}>
              <DropdownMenuSubTrigger>
                {edge === "top" ? "Top of page" : "Bottom of page"}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-64">
                <PositionChoices edge={edge} />
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ))}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Current position</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-56">
              {PAGE_NUMBER_FORMATS.map((format) => (
                <DropdownMenuItem
                  key={format.id}
                  onClick={() => editor.chain().focus().insertPageNumber(format.id).run()}
                >
                  {format.label}
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                    {marginText(pageNumberTokens(format.id), 1, 3, {
                      pageNumberStyle: style,
                      pageNumberStart: start,
                    })}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={numberFirstPage}
            onCheckedChange={(checked: boolean) => set({ numberFirstPage: checked })}
          >
            Number on first page
          </DropdownMenuCheckboxItem>
          <DropdownMenuItem onClick={() => setFormatOpen(true)}>
            Format page numbers…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={position === "none"}
            onClick={() => set({ pageNumbers: "none" })}
          >
            Remove page numbers
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FormatPageNumbersDialog open={formatOpen} onOpenChange={setFormatOpen} />
    </>
  );
}

/** Format page numbers…: the number style and the number the first page starts at. */
function FormatPageNumbersDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        {/* Mounted only while open, so each opening starts from the current settings. */}
        <FormatPageNumbersForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function FormatPageNumbersForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const style = useDocumentSettings((s) => s.pageNumberStyle);
  const start = useDocumentSettings((s) => s.pageNumberStart);
  const set = useDocumentSettings((s) => s.set);
  const [draftStyle, setDraftStyle] = useState(style);
  const [draftStart, setDraftStart] = useState(String(start));

  const startValue = Number(draftStart);
  const startInvalid = !Number.isInteger(startValue) || startValue < 1 || startValue > 9999;

  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (startInvalid) return;
    set({ pageNumberStyle: draftStyle, pageNumberStart: startValue });
    onDone();
  };

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Format page numbers</DialogTitle>
        <DialogDescription>
          Applies to the page numbers in the header, the footer and the text.
        </DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor={`${id}-style`}>Number format</FieldLabel>
        <NativeSelect
          id={`${id}-style`}
          className="w-full"
          value={draftStyle}
          onChange={(event) => setDraftStyle(event.target.value as PageNumberStyleId)}
        >
          {PAGE_NUMBER_STYLES.map((option) => (
            <NativeSelectOption key={option.id} value={option.id}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field data-invalid={startInvalid || undefined}>
        <FieldLabel htmlFor={`${id}-start`}>Start at</FieldLabel>
        <Input
          id={`${id}-start`}
          type="number"
          inputMode="numeric"
          min={1}
          max={9999}
          step={1}
          aria-invalid={startInvalid || undefined}
          className="tabular-nums"
          value={draftStart}
          onChange={(event) => setDraftStart(event.target.value)}
        />
        {startInvalid && <FieldError>Enter a whole number from 1 to 9999.</FieldError>}
      </Field>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={startInvalid}>
          Apply
        </Button>
      </DialogFooter>
    </form>
  );
}
