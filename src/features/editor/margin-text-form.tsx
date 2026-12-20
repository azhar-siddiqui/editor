import { IconAlignCenter, IconAlignLeft, IconAlignRight, type Icon } from "@tabler/icons-react";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import type { MarginAlign } from "./document-presets";
import { useDocumentSettings } from "./use-document-settings";

const MARGIN_ALIGN_OPTIONS: { value: MarginAlign; label: string; icon: Icon }[] = [
  { value: "left", label: "Align left", icon: IconAlignLeft },
  { value: "center", label: "Align center", icon: IconAlignCenter },
  { value: "right", label: "Align right", icon: IconAlignRight },
];

/**
 * The header's or footer's text and alignment, edited live. Shown in a popover from
 * Insert › Header / Footer and from the properties panel.
 */
export function MarginTextForm({
  band,
  onDone,
}: {
  band: "header" | "footer";
  onDone: () => void;
}) {
  const id = useId();
  const isHeader = band === "header";
  const name = isHeader ? "Header" : "Footer";
  const text = useDocumentSettings((s) => (isHeader ? s.headerText : s.footerText));
  const align = useDocumentSettings((s) => (isHeader ? s.headerAlign : s.footerAlign));
  const set = useDocumentSettings((s) => s.set);

  const setText = (value: string) => set(isHeader ? { headerText: value } : { footerText: value });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onDone();
      }}
      className="flex flex-col gap-4"
    >
      <Field>
        <FieldLabel htmlFor={`${id}-text`}>{name} text</FieldLabel>
        <Input
          id={`${id}-text`}
          placeholder={isHeader ? "Document title" : "Company name"}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel id={`${id}-align`}>Alignment</FieldLabel>
        <ToggleGroup
          aria-labelledby={`${id}-align`}
          variant="outline"
          size="sm"
          spacing={0}
          value={[align]}
          onValueChange={(values: string[]) => {
            const next = values[0] as MarginAlign | undefined;
            if (next) set(isHeader ? { headerAlign: next } : { footerAlign: next });
          }}
        >
          {MARGIN_ALIGN_OPTIONS.map(({ value, label, icon: AlignIcon }) => (
            <ToggleGroupItem key={value} value={value} aria-label={label} className="flex-1">
              <AlignIcon />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      <div className="flex justify-end gap-2">
        {text && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setText("");
              onDone();
            }}
          >
            Remove {name.toLowerCase()}
          </Button>
        )}
        <Button type="submit">Done</Button>
      </div>
    </form>
  );
}
