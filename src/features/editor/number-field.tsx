import { cn } from "cn";
import { useId, useState, type KeyboardEvent } from "react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";

/**
 * A number typed in a text box and applied on Enter or when the box loses focus; Escape puts
 * the value back. Give it a `key` from its value so it shows changes made elsewhere.
 */
export function NumberField({
  label,
  unit,
  value,
  parse,
  error,
  disabled,
  inline,
  onCommit,
}: {
  label: string;
  unit?: string;
  value: string;
  parse: (text: string) => number | null;
  error: string;
  disabled?: boolean;
  /** Label and a small box on one line, for the ribbon; the error shows in a tooltip. */
  inline?: boolean;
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
    <Field
      data-invalid={invalid}
      orientation={inline ? "horizontal" : "vertical"}
      className={cn(inline && "justify-between gap-2")}
    >
      <FieldLabel htmlFor={id} className={cn(inline && "text-xs font-normal whitespace-nowrap")}>
        {label}
      </FieldLabel>
      <InputGroup
        // Two of these stack in the ribbon; a taller box gets its focus ring cut off.
        className={cn(inline && "h-6 w-20 shrink-0 rounded-md")}
        title={inline && invalid ? error : undefined}
      >
        <InputGroupInput
          id={id}
          inputMode={unit ? "decimal" : "numeric"}
          aria-invalid={invalid}
          disabled={disabled}
          className={cn("tabular-nums", inline && "h-full text-xs md:text-xs")}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
        />
        {unit && (
          <InputGroupAddon align="inline-end">
            <InputGroupText className={cn(inline && "text-xs font-normal")}>{unit}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
      {invalid && <FieldError className={cn(inline && "sr-only")}>{error}</FieldError>}
    </Field>
  );
}
