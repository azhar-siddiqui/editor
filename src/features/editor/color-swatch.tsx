import { IconSlash } from "@tabler/icons-react";

/** A color's swatch, or a crossed-out square for no color. */
export function ColorSwatch({ color }: { color: string | null }) {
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
