import { IconBorderOuter, IconHighlight, IconSticker } from "@tabler/icons-react";
import { cn } from "cn";
import { useId, useState, type FormEvent, type ReactNode } from "react";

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
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useTooltipTitle } from "@/hooks/use-user-settings";

import { ColorSwatch } from "./color-swatch";
import { PAGE_BORDERS, PAGE_COLORS, WATERMARKS, type PageBorderId } from "./document-presets";
import { MENU_TRIGGER_CLASS, MenuTriggerFace } from "./ribbon-controls";
import { useDocumentSettings } from "./use-document-settings";

const NONE = "none";
const CUSTOM = "custom";

/** A tall ribbon button with its menu. */
function RibbonMenu({
  label,
  tooltip,
  icon,
  children,
}: {
  label: string;
  tooltip: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const tooltipTitle = useTooltipTitle();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" title={tooltipTitle(tooltip)} className={MENU_TRIGGER_CLASS} />
        }
      >
        <MenuTriggerFace icon={icon} label={label} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Design › Watermark: a standard text or the user's own, behind every page. */
export function WatermarkMenu() {
  const watermark = useDocumentSettings((s) => s.watermark);
  const set = useDocumentSettings((s) => s.set);
  const [customOpen, setCustomOpen] = useState(false);
  const custom = watermark !== "" && !WATERMARKS.some(({ text }) => text === watermark);

  return (
    <>
      <RibbonMenu label="Watermark" tooltip="Pale text behind every page" icon={<IconSticker />}>
        <DropdownMenuRadioGroup
          value={custom ? CUSTOM : watermark || NONE}
          onValueChange={(next: string) => {
            if (next !== CUSTOM) set({ watermark: next === NONE ? "" : next });
          }}
        >
          <DropdownMenuRadioItem value={NONE} closeOnClick>
            No watermark
          </DropdownMenuRadioItem>
          {WATERMARKS.map(({ label, text }) => (
            <DropdownMenuRadioItem key={text} value={text} closeOnClick>
              {label}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuRadioItem value={CUSTOM} closeOnClick onClick={() => setCustomOpen(true)}>
            <span className="flex min-w-0 flex-col">
              Custom text…
              {custom && (
                <span className="truncate text-xs text-muted-foreground">{watermark}</span>
              )}
            </span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </RibbonMenu>
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="sm:max-w-sm">
          {/* Mounted only while open, so each opening starts from the current text. */}
          <CustomWatermarkForm onDone={() => setCustomOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function CustomWatermarkForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const watermark = useDocumentSettings((s) => s.watermark);
  const set = useDocumentSettings((s) => s.set);
  const [text, setText] = useState(watermark);

  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    set({ watermark: text.trim() });
    onDone();
  };

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Custom watermark</DialogTitle>
        <DialogDescription>Shown behind the text on every page.</DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor={id}>Text</FieldLabel>
        <Input
          id={id}
          maxLength={40}
          placeholder="e.g. Internal use only"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={!text.trim()}>
          Apply
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Design › Page color; also in the properties panel's colors. */
export function PageColorMenu() {
  const pageColor = useDocumentSettings((s) => s.pageColor);
  const set = useDocumentSettings((s) => s.set);

  return (
    <RibbonMenu label="Page color" tooltip="Color behind every page" icon={<IconHighlight />}>
      <DropdownMenuRadioGroup
        value={pageColor ?? NONE}
        onValueChange={(next: string) => set({ pageColor: next === NONE ? null : next })}
      >
        <DropdownMenuRadioItem value={NONE} closeOnClick>
          <ColorSwatch color={null} />
          No color
        </DropdownMenuRadioItem>
        {PAGE_COLORS.map(({ label, value }) => (
          <DropdownMenuRadioItem key={value} value={value} closeOnClick>
            <ColorSwatch color={value} />
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </RibbonMenu>
  );
}

const BORDER_PREVIEW_CLASS: Record<PageBorderId, string> = {
  none: "border-t-0",
  thin: "border-t",
  thick: "border-t-3",
  double: "border-t-3 border-double",
  dashed: "border-t-2 border-dashed",
  dotted: "border-t-2 border-dotted",
};

/** Design › Page borders: a line around every page. */
export function PageBordersMenu() {
  const pageBorder = useDocumentSettings((s) => s.pageBorder);
  const set = useDocumentSettings((s) => s.set);

  return (
    <RibbonMenu label="Page borders" tooltip="A line around every page" icon={<IconBorderOuter />}>
      <DropdownMenuRadioGroup
        value={pageBorder}
        onValueChange={(next: PageBorderId) => set({ pageBorder: next })}
      >
        {[{ id: "none", label: "No border" } as const, ...PAGE_BORDERS].map(({ id, label }) => (
          <DropdownMenuRadioItem key={id} value={id} closeOnClick>
            <span aria-hidden className={cn("w-8 border-current", BORDER_PREVIEW_CLASS[id])} />
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </RibbonMenu>
  );
}
