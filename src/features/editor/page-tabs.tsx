import {
  IconBoxMargin,
  IconFileHorizontal,
  IconFile,
  IconLayoutBottombar,
  IconLayoutSidebarRight,
  IconLineHeight,
  IconRectangleVertical,
  IconZoomIn,
  IconZoomOut,
  IconZoomReset,
  type Icon,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatPercent } from "@/lib/format";

import { DOCUMENT_THEMES, PAGE_MARGINS, PAGE_SIZES, PARAGRAPH_SPACINGS } from "./document-presets";
import { LargeButton, RibbonGroup, RibbonRow, ShortcutKeys } from "./ribbon-controls";
import { useDocumentSettings } from "./use-document-settings";

interface MenuOption {
  id: string;
  label: string;
  detail?: string;
}

/** A tall ribbon button that opens a single-choice menu (page size, margins, …). */
function ChoiceMenu<T extends string>({
  label,
  icon: IconComponent,
  value,
  options,
  onChange,
}: {
  label: string;
  icon: Icon;
  value: T;
  options: readonly MenuOption[];
  onChange: (value: T) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-auto min-w-16 flex-col gap-1 px-2 py-1.5 text-xs font-normal"
          />
        }
      >
        <IconComponent className="size-5" />
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuRadioGroup value={value} onValueChange={(next: T) => onChange(next)}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.id} value={option.id}>
              <span className="flex flex-col">
                {option.label}
                {option.detail && (
                  <span className="text-xs text-muted-foreground">{option.detail}</span>
                )}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DesignTab() {
  const themeId = useDocumentSettings((s) => s.themeId);
  const spacing = useDocumentSettings((s) => s.paragraphSpacing);
  const set = useDocumentSettings((s) => s.set);

  return (
    <>
      <RibbonGroup label="Themes">
        <RibbonRow>
          {DOCUMENT_THEMES.map((theme) => (
            <Button
              key={theme.id}
              variant="ghost"
              aria-pressed={themeId === theme.id}
              onClick={() => set({ themeId: theme.id })}
              className="h-14 w-20 flex-col gap-0.5 border-border bg-card font-normal aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:ring-2 aria-pressed:ring-primary/25"
            >
              <span
                className="text-lg font-semibold"
                style={{ color: theme.headingColor, fontFamily: theme.headingFont }}
              >
                Aa
              </span>
              <span className="text-xs text-muted-foreground">{theme.label}</span>
            </Button>
          ))}
        </RibbonRow>
      </RibbonGroup>
      <RibbonGroup label="Document formatting">
        <RibbonRow>
          <ChoiceMenu
            label="Paragraph spacing"
            icon={IconLineHeight}
            value={spacing}
            options={PARAGRAPH_SPACINGS}
            onChange={(next) => set({ paragraphSpacing: next })}
          />
        </RibbonRow>
      </RibbonGroup>
    </>
  );
}

export function LayoutTab() {
  const pageSize = useDocumentSettings((s) => s.pageSize);
  const orientation = useDocumentSettings((s) => s.orientation);
  const margins = useDocumentSettings((s) => s.margins);
  const set = useDocumentSettings((s) => s.set);

  return (
    <RibbonGroup label="Page setup">
      <RibbonRow>
        <ChoiceMenu
          label="Margins"
          icon={IconBoxMargin}
          value={margins}
          options={PAGE_MARGINS}
          onChange={(next) => set({ margins: next })}
        />
        <ChoiceMenu
          label="Size"
          icon={IconFile}
          value={pageSize}
          options={PAGE_SIZES}
          onChange={(next) => set({ pageSize: next })}
        />
        <LargeButton
          label="Portrait"
          icon={IconRectangleVertical}
          tooltip="Tall pages"
          pressed={orientation === "portrait"}
          onClick={() => set({ orientation: "portrait" })}
        />
        <LargeButton
          label="Landscape"
          icon={IconFileHorizontal}
          tooltip="Wide pages"
          pressed={orientation === "landscape"}
          onClick={() => set({ orientation: "landscape" })}
        />
      </RibbonRow>
    </RibbonGroup>
  );
}

export function ViewTab() {
  const zoom = useDocumentSettings((s) => s.zoom);
  const panelOpen = useDocumentSettings((s) => s.panelOpen);
  const statusBarVisible = useDocumentSettings((s) => s.statusBarVisible);
  const set = useDocumentSettings((s) => s.set);
  const zoomBy = useDocumentSettings((s) => s.zoomBy);

  return (
    <>
      <RibbonGroup label="Zoom">
        <RibbonRow>
          <LargeButton
            label="Zoom out"
            icon={IconZoomOut}
            tooltip="Zoom out"
            onClick={() => zoomBy(-1)}
          />
          <LargeButton
            label={formatPercent(zoom)}
            icon={IconZoomReset}
            tooltip="Reset zoom"
            pressed={zoom === 1}
            onClick={() => set({ zoom: 1 })}
          />
          <LargeButton
            label="Zoom in"
            icon={IconZoomIn}
            tooltip="Zoom in"
            onClick={() => zoomBy(1)}
          />
        </RibbonRow>
      </RibbonGroup>
      <RibbonGroup label="Show">
        <RibbonRow>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  aria-pressed={panelOpen}
                  onClick={() => set({ panelOpen: !panelOpen })}
                  className="h-auto min-w-16 flex-col gap-1 px-2 py-1.5 text-xs font-normal aria-pressed:bg-muted"
                />
              }
            >
              <IconLayoutSidebarRight className="size-5" />
              Properties
            </TooltipTrigger>
            <TooltipContent>
              Show or hide the properties panel
              <ShortcutKeys keys={["Shift", "P"]} />
            </TooltipContent>
          </Tooltip>
          <LargeButton
            label="Status bar"
            icon={IconLayoutBottombar}
            tooltip="Show or hide word count and zoom"
            pressed={statusBarVisible}
            onClick={() => set({ statusBarVisible: !statusBarVisible })}
          />
        </RibbonRow>
      </RibbonGroup>
    </>
  );
}
