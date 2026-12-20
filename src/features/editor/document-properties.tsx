import {
  IconFileHorizontal,
  IconRectangleVertical,
  IconSlash,
  IconTrash,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { useId, useState, type KeyboardEvent } from "react";
import { useShallow } from "zustand/react/shallow";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatMeasure } from "@/lib/format";

import {
  CUSTOM_MARGIN_MM,
  CUSTOM_PAGE_SIZE_MM,
  PAGE_MARGINS,
  PAGE_NUMBER_ALIGNS,
  PAGE_NUMBER_FORMATS,
  PAGE_NUMBER_STYLES,
  PAGE_COLORS,
  PAGE_SIZES,
  TEXT_COLORS,
  type ColorOption,
  type Orientation,
  type PageMarginId,
  type PageNumberFormatId,
  type PageNumberPositionId,
  type PageNumberStyleId,
  type PageSizeId,
} from "./document-presets";
import { MarginTextForm } from "./margin-text-form";
import { parseMarginCentimetres } from "./page-margins-menu";
import { parsePageCentimetres } from "./page-size-menu";
import { PanelSection } from "./panel-section";
import {
  resolveMargins,
  resolvePageSize,
  useDocumentSettings,
  type PageMargins,
} from "./use-document-settings";
import type { PageOrientation } from "./use-page-orientation";

/** Millimetres as centimetres for an input, e.g. `2.54`. */
const cm = (mm: number) => formatMeasure(mm / 10);

const SIZE_GROUPS = [
  { id: "paper", label: "Paper" },
  { id: "envelope", label: "Envelopes" },
] as const;

const SIZE_ITEMS = [
  ...PAGE_SIZES.map((size) => ({ value: size.id as PageSizeId, label: size.label })),
  { value: "custom" as PageSizeId, label: "Custom size" },
];

const MARGIN_ITEMS = [
  ...PAGE_MARGINS.map((m) => ({ value: m.id as PageMarginId, label: m.label })),
  { value: "custom" as PageMarginId, label: "Custom" },
];

const ORIENTATIONS = [
  { value: "portrait", label: "Portrait", icon: IconRectangleVertical },
  { value: "landscape", label: "Landscape", icon: IconFileHorizontal },
] as const;

const POSITION_ITEMS: { value: PageNumberPositionId; label: string }[] = [
  { value: "none", label: "None" },
  ...(["top", "bottom"] as const).flatMap((edge) =>
    PAGE_NUMBER_ALIGNS.map((align) => ({
      value: `${edge}-${align.id}` as const,
      label: `${edge === "top" ? "Top" : "Bottom"} ${align.label.toLowerCase()}`,
    })),
  ),
];

const STYLE_ITEMS = PAGE_NUMBER_STYLES.map((s) => ({ value: s.id, label: s.label }));
const FORMAT_ITEMS = PAGE_NUMBER_FORMATS.map((f) => ({ value: f.id, label: f.label }));

const MARGIN_SIDES = [
  { key: "topMm", label: "Top in cm" },
  { key: "bottomMm", label: "Bottom in cm" },
  { key: "leftMm", label: "Left in cm" },
  { key: "rightMm", label: "Right in cm" },
] as const;

/** The start number for page numbers, or null when it is not a whole number from 0 to 9999. */
function parsePageNumberStart(value: string) {
  const number = Number(value);
  return value.trim() !== "" && Number.isInteger(number) && number >= 0 && number <= 9999
    ? number
    : null;
}

/**
 * The Document tab of the properties panel: page size, orientation and margins; header and
 * footer; page numbers. Each control edits the same settings as the Layout and Insert tabs.
 */
export function DocumentProperties({
  editor,
  orientation,
}: {
  editor: Editor;
  orientation: PageOrientation;
}) {
  return (
    <>
      <PageSetupSection orientation={orientation} />
      <Separator />
      <HeaderFooterSection />
      <Separator />
      <PageNumbersSection />
      <Separator />
      <ColorsSection />
      <Separator />
      <ClearDocumentButton editor={editor} />
    </>
  );
}

function PageSetupSection({ orientation }: { orientation: PageOrientation }) {
  const id = useId();
  const pageSize = useDocumentSettings((s) => s.pageSize);
  const customPageSize = useDocumentSettings((s) => s.customPageSize);
  const marginsId = useDocumentSettings((s) => s.margins);
  const customMargins = useDocumentSettings((s) => s.customMargins);
  const set = useDocumentSettings((s) => s.set);

  const size = resolvePageSize(pageSize, customPageSize);
  const margins = resolveMargins(marginsId, customMargins);
  const sizeError = `Enter ${cm(CUSTOM_PAGE_SIZE_MM.min)} to ${cm(CUSTOM_PAGE_SIZE_MM.max)} cm.`;
  const marginError = `Enter ${cm(CUSTOM_MARGIN_MM.min)} to ${cm(CUSTOM_MARGIN_MM.max)} cm.`;

  // Typing a width or height turns the size into a custom one, starting from the size in use.
  const setSize = (patch: Partial<typeof customPageSize>) =>
    set({
      pageSize: "custom",
      customPageSize: { widthMm: size.widthMm, heightMm: size.heightMm, ...patch },
    });
  // Likewise for one margin: the others keep their values.
  const setMargin = (patch: Partial<PageMargins>) => {
    const { topMm, bottomMm, leftMm, rightMm } = margins;
    set({ margins: "custom", customMargins: { topMm, bottomMm, leftMm, rightMm, ...patch } });
  };

  return (
    <PanelSection title="Page setup">
      <Field>
        <FieldLabel htmlFor={`${id}-size`}>Size</FieldLabel>
        <Select
          items={SIZE_ITEMS}
          value={pageSize}
          onValueChange={(next: PageSizeId | null) => {
            if (next === "custom") setSize({});
            else if (next) set({ pageSize: next });
          }}
        >
          <SelectTrigger id={`${id}-size`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SIZE_GROUPS.map((group) => (
              <SelectGroup key={group.id}>
                <SelectLabel>{group.label}</SelectLabel>
                {PAGE_SIZES.filter((s) => s.group === group.id).map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
                <SelectSeparator />
              </SelectGroup>
            ))}
            <SelectItem value="custom">Custom size</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          key={`w-${size.widthMm}`}
          label="Width in cm"
          unit="cm"
          value={cm(size.widthMm)}
          parse={parsePageCentimetres}
          error={sizeError}
          onCommit={(widthMm) => setSize({ widthMm })}
        />
        <NumberField
          key={`h-${size.heightMm}`}
          label="Height in cm"
          unit="cm"
          value={cm(size.heightMm)}
          parse={parsePageCentimetres}
          error={sizeError}
          onCommit={(heightMm) => setSize({ heightMm })}
        />
      </div>
      <ToggleGroup
        aria-label="Orientation"
        variant="outline"
        size="sm"
        spacing={0}
        className="w-full"
        value={orientation.document ? [orientation.document] : []}
        onValueChange={(values: string[]) => {
          const next = values[0] as Orientation | undefined;
          if (next) orientation.apply("document", next);
        }}
      >
        {ORIENTATIONS.map(({ value, label, icon: OrientationIcon }) => (
          <ToggleGroupItem key={value} value={value} className="flex-1">
            <OrientationIcon />
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Field>
        <FieldLabel htmlFor={`${id}-margins`}>Margins</FieldLabel>
        <Select
          items={MARGIN_ITEMS}
          value={marginsId}
          onValueChange={(next: PageMarginId | null) => {
            if (next === "custom") setMargin({});
            else if (next) set({ margins: next });
          }}
        >
          <SelectTrigger id={`${id}-margins`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MARGIN_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {MARGIN_SIDES.map(({ key, label }) => (
          <NumberField
            key={`${key}-${margins[key]}`}
            label={label}
            unit="cm"
            value={cm(margins[key])}
            parse={parseMarginCentimetres}
            error={marginError}
            onCommit={(mm) => setMargin({ [key]: mm })}
          />
        ))}
      </div>
    </PanelSection>
  );
}

/** Edit header / Edit footer: the Insert tab's header and footer form, in a popover. */
function EditMarginTextButton({ band }: { band: "header" | "footer" }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="secondary" size="sm" />}>
        {band === "header" ? "Edit header" : "Edit footer"}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <MarginTextForm band={band} onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

function HeaderFooterSection() {
  return (
    <PanelSection title="Header & footer">
      <div className="flex flex-wrap gap-2">
        <EditMarginTextButton band="header" />
        <EditMarginTextButton band="footer" />
      </div>
    </PanelSection>
  );
}

function PageNumbersSection() {
  const id = useId();
  const position = useDocumentSettings((s) => s.pageNumbers);
  const numberFirstPage = useDocumentSettings((s) => s.numberFirstPage);
  const style = useDocumentSettings((s) => s.pageNumberStyle);
  const format = useDocumentSettings((s) => s.pageNumberFormat);
  const start = useDocumentSettings((s) => s.pageNumberStart);
  const set = useDocumentSettings((s) => s.set);
  const none = position === "none";

  return (
    <PanelSection title="Page numbers">
      <Field>
        <FieldLabel htmlFor={`${id}-position`}>Position</FieldLabel>
        <Select
          items={POSITION_ITEMS}
          value={position}
          onValueChange={(next: PageNumberPositionId | null) => {
            if (next) set({ pageNumbers: next });
          }}
        >
          <SelectTrigger id={`${id}-position`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {POSITION_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field orientation="horizontal">
        <Switch
          id={`${id}-first`}
          checked={numberFirstPage}
          disabled={none}
          onCheckedChange={(checked) => set({ numberFirstPage: checked })}
        />
        <FieldLabel htmlFor={`${id}-first`} className="font-normal">
          Number on first page
        </FieldLabel>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-style`}>Format</FieldLabel>
        <Select
          items={STYLE_ITEMS}
          value={style}
          disabled={none}
          onValueChange={(next: PageNumberStyleId | null) => {
            if (next) set({ pageNumberStyle: next });
          }}
        >
          <SelectTrigger id={`${id}-style`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STYLE_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-text`}>Style</FieldLabel>
        <Select
          items={FORMAT_ITEMS}
          value={format}
          disabled={none}
          onValueChange={(next: PageNumberFormatId | null) => {
            if (next) set({ pageNumberFormat: next });
          }}
        >
          <SelectTrigger id={`${id}-text`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FORMAT_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <NumberField
        key={`start-${start}`}
        label="Start at"
        value={String(start)}
        parse={parsePageNumberStart}
        error="Enter a whole number from 0 to 9999."
        disabled={none}
        onCommit={(next) => set({ pageNumberStart: next })}
      />
    </PanelSection>
  );
}

const NO_COLOR = "none";

const COLOR_FIELDS = [
  { key: "pageColor", label: "Page", options: PAGE_COLORS },
  { key: "textColor", label: "Text", options: TEXT_COLORS },
  { key: "accentColor", label: "Accent", options: TEXT_COLORS },
] as const;

/** A color's swatch, or a crossed-out square for no color. */
function Swatch({ color }: { color: string | null }) {
  return color ? (
    <span
      aria-hidden
      className="size-4 shrink-0 rounded-sm border border-border"
      style={{ background: color }}
    />
  ) : (
    <span
      aria-hidden
      className="flex size-4 shrink-0 items-center justify-center rounded-sm border border-border text-muted-foreground"
    >
      <IconSlash className="size-3.5" />
    </span>
  );
}

function ColorSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly ColorOption[];
  value: string | null;
  onChange: (color: string | null) => void;
}) {
  const id = useId();
  const items = [
    { value: NO_COLOR, label: "No color" },
    ...options.map((option) => ({ value: option.value, label: option.label })),
  ];

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        value={value ?? NO_COLOR}
        onValueChange={(next: string | null) => onChange(next && next !== NO_COLOR ? next : null)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue>
            {(current: string) => (
              <>
                <Swatch color={current === NO_COLOR ? null : current} />
                {items.find((item) => item.value === current)?.label ?? "No color"}
              </>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              <Swatch color={item.value === NO_COLOR ? null : item.value} />
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** Page, text and accent (headings and links) colors for the whole document. */
function ColorsSection() {
  const colors = useDocumentSettings(
    useShallow((s) => ({
      pageColor: s.pageColor,
      textColor: s.textColor,
      accentColor: s.accentColor,
    })),
  );
  const set = useDocumentSettings((s) => s.set);

  return (
    <PanelSection title="Colors">
      {COLOR_FIELDS.map(({ key, label, options }) => (
        <ColorSelect
          key={key}
          label={label}
          options={options}
          value={colors[key]}
          onChange={(color) => set({ [key]: color })}
        />
      ))}
    </PanelSection>
  );
}

/**
 * A number typed in a text box and applied on Enter or when the box loses focus; Escape puts
 * the value back. Give it a `key` from its value so it shows changes made elsewhere.
 */
function NumberField({
  label,
  unit,
  value,
  parse,
  error,
  disabled,
  onCommit,
}: {
  label: string;
  unit?: string;
  value: string;
  parse: (text: string) => number | null;
  error: string;
  disabled?: boolean;
  onCommit: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const parsed = parse(draft);
  const invalid = parsed === null || undefined;

  const commit = () => {
    if (draft !== value && parsed !== null) onCommit(parsed);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") commit();
    if (event.key === "Escape") setDraft(value);
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          inputMode={unit ? "decimal" : "numeric"}
          aria-invalid={invalid}
          disabled={disabled}
          className="tabular-nums"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
        />
        {unit && (
          <InputGroupAddon align="inline-end">
            <InputGroupText>{unit}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
      {invalid && <FieldError>{error}</FieldError>}
    </Field>
  );
}

function ClearDocumentButton({ editor }: { editor: Editor }) {
  const clear = () => {
    editor.chain().focus().clearContent(true).run();
    toast.add({ title: "Document cleared", description: "Undo with Ctrl/⌘ Z.", type: "success" });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" className="self-start" />}>
        <IconTrash />
        Clear document
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear the whole document?</AlertDialogTitle>
          <AlertDialogDescription>
            All text, tables and images on the page are removed. You can undo this until you leave
            the editor.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={clear}>
            Clear document
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
