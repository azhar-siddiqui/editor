import { useId } from "react";
import {
  IconCheck,
  IconDeviceDesktop,
  IconMoon,
  IconPalette,
  IconRestore,
  IconSun,
} from "@tabler/icons-react";
import { cn } from "cn";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTooltipTitle } from "@/hooks/use-user-settings";
import { ACCENTS, FONTS, LAYOUTS, RADII, type LayoutId } from "./appearance";
import { useAppearance } from "./appearance-provider";
import { LayoutPreview } from "./layout-preview";

const MODES = [
  { id: "light", label: "Light", icon: IconSun },
  { id: "dark", label: "Dark", icon: IconMoon },
  { id: "system", label: "System", icon: IconDeviceDesktop },
] as const;

/** Selected state for option buttons inside the panel. */
const OPTION_CLASS =
  "h-auto min-w-0 flex-1 border border-border py-1.5 font-normal text-muted-foreground hover:text-foreground data-pressed:border-primary/50 data-pressed:bg-accent data-pressed:font-medium data-pressed:text-accent-foreground";

export function AppearanceMenu() {
  const tooltipTitle = useTooltipTitle();
  const { theme, setTheme } = useTheme();
  const { appearance, setAppearance, resetAppearance } = useAppearance();

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Appearance settings"
                  className="text-muted-foreground"
                >
                  <IconPalette className="size-4" />
                </Button>
              }
            />
          }
        />
        <TooltipContent side="bottom">Appearance</TooltipContent>
      </Tooltip>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="max-h-(--available-height) w-80 overflow-hidden p-0"
      >
        {/* Capped at the available height; scrolls in a ScrollArea on short windows. */}
        <ScrollArea
          scrollArrows
          className="flex min-h-0 flex-col"
          viewportClassName="min-h-0 flex-1"
        >
          <div className="flex flex-col gap-4 p-4">
            <PopoverHeader>
              <PopoverTitle>Appearance</PopoverTitle>
              <PopoverDescription>Customize how Editor looks on this device.</PopoverDescription>
            </PopoverHeader>

            <Section label="Mode">
              {(labelId) => (
                <SingleChoice
                  labelId={labelId}
                  value={theme}
                  onChange={(v) => setTheme(v as typeof theme)}
                  options={MODES.map((m) => ({
                    value: m.id,
                    content: (
                      <>
                        <m.icon />
                        {m.label}
                      </>
                    ),
                  }))}
                />
              )}
            </Section>

            <Section label="Accent color">
              {(labelId) => (
                <ToggleGroup
                  aria-labelledby={labelId}
                  value={[appearance.accent]}
                  onValueChange={(v: string[]) =>
                    v[0] && setAppearance({ accent: v[0] as typeof appearance.accent })
                  }
                  className="grid w-full grid-cols-4 gap-2"
                >
                  {ACCENTS.map((accent) => (
                    <ToggleGroupItem
                      key={accent.id}
                      value={accent.id}
                      aria-label={accent.label}
                      title={tooltipTitle(accent.label)}
                      className={cn(OPTION_CLASS, "flex-col gap-1.5 py-2 text-xs")}
                    >
                      {/* Swatch previews the accent itself, so it's the one place a raw color is right. */}
                      <span
                        className="flex size-5 items-center justify-center rounded-full text-primary-foreground shadow-xs"
                        // oxlint-disable-next-line design/no-raw-colors
                        style={{ backgroundColor: `oklch(0.585 0.2 ${accent.hue})` }}
                      >
                        {appearance.accent === accent.id && (
                          <IconCheck className="size-3" stroke={3} />
                        )}
                      </span>
                      {accent.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              )}
            </Section>

            <Section label="Corner radius">
              {(labelId) => (
                <SingleChoice
                  labelId={labelId}
                  value={appearance.radius}
                  onChange={(v) => setAppearance({ radius: v as typeof appearance.radius })}
                  options={RADII.map((r) => ({
                    value: r.id,
                    content: (
                      <span className="flex flex-col items-center gap-1.5 py-0.5 text-xs">
                        <span
                          aria-hidden
                          className="size-4 shrink-0 rounded-none border-t-2 border-l-2 border-current"
                          style={{ borderTopLeftRadius: r.value }}
                        />
                        {r.label}
                      </span>
                    ),
                  }))}
                />
              )}
            </Section>

            <Section label="Font">
              {(labelId) => (
                <SingleChoice
                  labelId={labelId}
                  value={appearance.font}
                  onChange={(v) => setAppearance({ font: v as typeof appearance.font })}
                  options={FONTS.map((f) => ({
                    value: f.id,
                    content: <span style={{ fontFamily: f.family }}>{f.label}</span>,
                  }))}
                />
              )}
            </Section>

            <Section label="Layout">
              {(labelId) => (
                <ToggleGroup
                  aria-labelledby={labelId}
                  value={[appearance.layout]}
                  onValueChange={(v: string[]) =>
                    v[0] && setAppearance({ layout: v[0] as LayoutId })
                  }
                  className="grid w-full grid-cols-3 gap-2"
                >
                  {LAYOUTS.map((l) => (
                    <ToggleGroupItem
                      key={l.id}
                      value={l.id}
                      title={tooltipTitle(l.description)}
                      className={cn(OPTION_CLASS, "flex-col gap-1.5 p-1.5 pb-1 text-xs")}
                    >
                      <LayoutPreview layout={l.id} />
                      {l.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              )}
            </Section>

            <Separator />
            <Button
              variant="ghost"
              size="sm"
              className="self-start text-muted-foreground"
              onClick={() => {
                resetAppearance();
                setTheme("dark");
              }}
            >
              <IconRestore data-icon="inline-start" />
              Reset to defaults
            </Button>
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

function Section({
  label,
  children,
}: {
  label: string;
  children: (labelId: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <p id={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </p>
      {children(id)}
    </div>
  );
}

function SingleChoice({
  labelId,
  value,
  onChange,
  options,
}: {
  labelId: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; content: React.ReactNode; title?: string }>;
}) {
  const tooltipTitle = useTooltipTitle();
  return (
    <ToggleGroup
      aria-labelledby={labelId}
      value={[value]}
      // Single-select: ignore the "deselect" that clicking the active item would cause.
      onValueChange={(v: string[]) => v[0] && onChange(v[0])}
      className="grid w-full auto-cols-fr grid-flow-col gap-2"
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          title={tooltipTitle(o.title)}
          size="sm"
          className={OPTION_CLASS}
        >
          {o.content}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
