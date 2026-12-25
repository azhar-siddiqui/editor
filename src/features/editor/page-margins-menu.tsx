import { IconBoxMargin } from "@tabler/icons-react";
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
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useTooltipTitle } from "@/hooks/use-user-settings";
import { formatMeasure } from "@/lib/format";

import { CUSTOM_MARGIN_MM, PAGE_MARGINS, type PageMarginId } from "./document-presets";
import { MENU_TRIGGER_CLASS, MenuTriggerFace } from "./ribbon-controls";
import { resolveMargins, useDocumentSettings, type PageMargins } from "./use-document-settings";

const cm = (mm: number) => formatMeasure(mm / 10);

/** "2.54 cm all sides", or each side: "T 2.54 · B 2.54 · L 1.9 · R 1.9 cm". */
export function marginsDetail({ topMm, bottomMm, leftMm, rightMm }: PageMargins) {
  if (topMm === bottomMm && topMm === leftMm && topMm === rightMm)
    return `${cm(topMm)} cm all sides`;
  return `T ${cm(topMm)} · B ${cm(bottomMm)} · L ${cm(leftMm)} · R ${cm(rightMm)} cm`;
}

/** Layout › Margins: Word's presets, and custom margins for each side. */
export function PageMarginsMenu() {
  const tooltipTitle = useTooltipTitle();
  const margins = useDocumentSettings((s) => s.margins);
  const custom = useDocumentSettings((s) => s.customMargins);
  const set = useDocumentSettings((s) => s.set);
  const [customOpen, setCustomOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              title={tooltipTitle("Page margins")}
              className={MENU_TRIGGER_CLASS}
            />
          }
        >
          <MenuTriggerFace icon={<IconBoxMargin />} label="Margins" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuRadioGroup
            value={margins}
            onValueChange={(next: PageMarginId) => {
              if (next === "custom") setCustomOpen(true);
              else set({ margins: next });
            }}
          >
            {PAGE_MARGINS.map((preset) => (
              <DropdownMenuRadioItem key={preset.id} value={preset.id} closeOnClick>
                <span className="flex flex-col">
                  {preset.label}
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {preset.detail}
                  </span>
                </span>
              </DropdownMenuRadioItem>
            ))}
            <DropdownMenuSeparator />
            {/* Picking it again opens the dialog to change the custom margins. */}
            <DropdownMenuRadioItem
              value="custom"
              closeOnClick
              onClick={() => {
                if (margins === "custom") setCustomOpen(true);
              }}
            >
              <span className="flex flex-col">
                Custom margins…
                {margins === "custom" && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {marginsDetail(custom)}
                  </span>
                )}
              </span>
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="sm:max-w-sm">
          {/* Mounted only while open, so each opening starts from the current margins. */}
          <CustomMarginsForm onDone={() => setCustomOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

const { min, max } = CUSTOM_MARGIN_MM;

/** A margin typed in centimetres, or null when it is empty or out of range. */
export function parseMarginCentimetres(value: string) {
  if (value.trim() === "") return null;
  const mm = Number(value.replace(",", ".")) * 10;
  return Number.isFinite(mm) && mm >= min && mm <= max ? mm : null;
}

const SIDES = [
  { key: "topMm", label: "Top" },
  { key: "bottomMm", label: "Bottom" },
  { key: "leftMm", label: "Left" },
  { key: "rightMm", label: "Right" },
] as const;

type Side = (typeof SIDES)[number]["key"];

function CustomMarginsForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const margins = useDocumentSettings((s) => s.margins);
  const custom = useDocumentSettings((s) => s.customMargins);
  const set = useDocumentSettings((s) => s.set);
  // Start from the margins in use, so custom margins can be made from a preset.
  const start = resolveMargins(margins, custom);
  const [values, setValues] = useState<Record<Side, string>>({
    topMm: String(start.topMm / 10),
    bottomMm: String(start.bottomMm / 10),
    leftMm: String(start.leftMm / 10),
    rightMm: String(start.rightMm / 10),
  });
  const parsed = {
    topMm: parseMarginCentimetres(values.topMm),
    bottomMm: parseMarginCentimetres(values.bottomMm),
    leftMm: parseMarginCentimetres(values.leftMm),
    rightMm: parseMarginCentimetres(values.rightMm),
  };
  const valid = Object.values(parsed).every((mm) => mm !== null);
  const error = `Enter a margin from ${cm(min)} to ${cm(max)} cm.`;

  const apply = (event: FormEvent) => {
    event.preventDefault();
    const { topMm, bottomMm, leftMm, rightMm } = parsed;
    if (topMm === null || bottomMm === null || leftMm === null || rightMm === null) return;
    set({ margins: "custom", customMargins: { topMm, bottomMm, leftMm, rightMm } });
    onDone();
  };

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Custom margins</DialogTitle>
        <DialogDescription>
          Margins in centimetres. On small pages, each margin is kept to 30% of the page.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-4">
        {SIDES.map(({ key, label }) => {
          const invalid = parsed[key] === null || undefined;
          return (
            <Field key={key} data-invalid={invalid}>
              <FieldLabel htmlFor={`${id}-${key}`}>{label} (cm)</FieldLabel>
              <Input
                id={`${id}-${key}`}
                inputMode="decimal"
                aria-invalid={invalid}
                className="tabular-nums"
                value={values[key]}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
              />
              {invalid && <FieldError>{error}</FieldError>}
            </Field>
          );
        })}
      </div>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={!valid}>
          Apply
        </Button>
      </DialogFooter>
    </form>
  );
}
