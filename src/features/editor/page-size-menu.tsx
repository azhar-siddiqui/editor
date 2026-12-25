import { IconFile } from "@tabler/icons-react";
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
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useTooltipTitle } from "@/hooks/use-user-settings";
import { formatMeasure } from "@/lib/format";

import { CUSTOM_PAGE_SIZE_MM, PAGE_SIZES, type PageSizeId } from "./document-presets";
import { MENU_TRIGGER_CLASS, MenuTriggerFace } from "./ribbon-controls";
import { useDocumentSettings } from "./use-document-settings";

/** "21 × 29.7 cm": a page size in centimetres, as Word shows it. */
export function pageSizeDetail({ widthMm, heightMm }: { widthMm: number; heightMm: number }) {
  return `${formatMeasure(widthMm / 10)} × ${formatMeasure(heightMm / 10)} cm`;
}

const GROUPS = [
  { id: "paper", label: "Paper" },
  { id: "envelope", label: "Envelopes" },
] as const;

/** Layout › Size: every standard paper and envelope size, and a custom size. */
export function PageSizeMenu() {
  const tooltipTitle = useTooltipTitle();
  const pageSize = useDocumentSettings((s) => s.pageSize);
  const custom = useDocumentSettings((s) => s.customPageSize);
  const set = useDocumentSettings((s) => s.set);
  const [customOpen, setCustomOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              title={tooltipTitle("Paper size")}
              className={MENU_TRIGGER_CLASS}
            />
          }
        >
          <MenuTriggerFace icon={<IconFile />} label="Size" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuRadioGroup
            value={pageSize}
            onValueChange={(next: PageSizeId) => {
              if (next === "custom") setCustomOpen(true);
              else set({ pageSize: next });
            }}
          >
            {GROUPS.map((group) => (
              <DropdownMenuGroup key={group.id}>
                <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                {PAGE_SIZES.filter((size) => size.group === group.id).map((size) => (
                  <DropdownMenuRadioItem key={size.id} value={size.id} closeOnClick>
                    <span className="flex flex-col">
                      {size.label}
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {pageSizeDetail(size)}
                      </span>
                    </span>
                  </DropdownMenuRadioItem>
                ))}
                <DropdownMenuSeparator />
              </DropdownMenuGroup>
            ))}
            {/* Picking it again opens the dialog to change the custom size. */}
            <DropdownMenuRadioItem
              value="custom"
              closeOnClick
              onClick={() => {
                if (pageSize === "custom") setCustomOpen(true);
              }}
            >
              <span className="flex flex-col">
                Custom size…
                {pageSize === "custom" && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {pageSizeDetail(custom)}
                  </span>
                )}
              </span>
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="sm:max-w-sm">
          {/* Mounted only while open, so each opening starts from the current size. */}
          <CustomSizeForm onDone={() => setCustomOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

const { min, max } = CUSTOM_PAGE_SIZE_MM;

/** A page length typed in centimetres, or null when it is out of range. */
export function parsePageCentimetres(value: string) {
  const mm = Number(value.replace(",", ".")) * 10;
  return Number.isFinite(mm) && mm >= min && mm <= max ? mm : null;
}

function CustomSizeForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const pageSize = useDocumentSettings((s) => s.pageSize);
  const custom = useDocumentSettings((s) => s.customPageSize);
  const set = useDocumentSettings((s) => s.set);
  // Start from the size in use, so a custom size can be made from a preset.
  const start =
    pageSize === "custom" ? custom : (PAGE_SIZES.find((p) => p.id === pageSize) ?? custom);
  const [width, setWidth] = useState(String(start.widthMm / 10));
  const [height, setHeight] = useState(String(start.heightMm / 10));
  const widthMm = parsePageCentimetres(width);
  const heightMm = parsePageCentimetres(height);
  const error = `Enter a size from ${formatMeasure(min / 10)} to ${formatMeasure(max / 10)} cm.`;

  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (widthMm === null || heightMm === null) return;
    set({ pageSize: "custom", customPageSize: { widthMm, heightMm } });
    onDone();
  };

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Custom page size</DialogTitle>
        <DialogDescription>
          Width and height in centimetres. Use Orientation to turn the page.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-4">
        <Field data-invalid={widthMm === null || undefined}>
          <FieldLabel htmlFor={`${id}-width`}>Width (cm)</FieldLabel>
          <Input
            id={`${id}-width`}
            inputMode="decimal"
            aria-invalid={widthMm === null || undefined}
            className="tabular-nums"
            value={width}
            onChange={(event) => setWidth(event.target.value)}
          />
          {widthMm === null && <FieldError>{error}</FieldError>}
        </Field>
        <Field data-invalid={heightMm === null || undefined}>
          <FieldLabel htmlFor={`${id}-height`}>Height (cm)</FieldLabel>
          <Input
            id={`${id}-height`}
            inputMode="decimal"
            aria-invalid={heightMm === null || undefined}
            className="tabular-nums"
            value={height}
            onChange={(event) => setHeight(event.target.value)}
          />
          {heightMm === null && <FieldError>{error}</FieldError>}
        </Field>
      </div>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={widthMm === null || heightMm === null}>
          Apply
        </Button>
      </DialogFooter>
    </form>
  );
}
