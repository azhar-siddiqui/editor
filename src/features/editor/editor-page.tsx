import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconChevronDown,
  IconLayoutSidebarRight,
  IconLayoutSidebarRightFilled,
  IconTable,
  IconZoomIn,
  IconZoomOut,
  IconZoomReset,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import { useEffect, type CSSProperties } from "react";

import { useLayout } from "@/components/appearance/appearance-provider";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useRegisterCommands } from "@/hooks/use-command-registry";
import { formatNumber, formatPercent } from "@/lib/format";

import "./editor.css";
import { DOCUMENT_THEMES, PARAGRAPH_SPACINGS, ZOOM_LEVELS } from "./document-presets";
import { HomeTab } from "./home-tab";
import { InsertTab } from "./insert-tab";
import { DesignTab, LayoutTab, ViewTab } from "./page-tabs";
import { PropertiesPanel } from "./properties-panel";
import { ShortcutKeys, ToolbarButton } from "./ribbon-controls";
import { useDocumentEditor, type SaveStatus } from "./use-document-editor";
import { useDocumentSettings, usePageGeometry, type RibbonTab } from "./use-document-settings";
import { useEditorSnapshot, type EditorSnapshot } from "./use-editor-snapshot";
import { usePageCount } from "./use-page-count";

const RIBBON_TABS: { id: RibbonTab; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "insert", label: "Insert" },
  { id: "design", label: "Design" },
  { id: "layout", label: "Layout" },
  { id: "view", label: "View" },
];

export function EditorPage() {
  const { editor, status, savedAt, retrySave } = useDocumentEditor();

  if (!editor) return <EditorSkeleton />;
  return <DocumentEditor editor={editor} status={status} savedAt={savedAt} retrySave={retrySave} />;
}

function DocumentEditor({
  editor,
  status,
  savedAt,
  retrySave,
}: {
  editor: Editor;
  status: SaveStatus;
  savedAt: Date | null;
  retrySave: () => void;
}) {
  const layout = useLayout();
  const snapshot = useEditorSnapshot(editor);
  const ribbonTab = useDocumentSettings((s) => s.ribbonTab);
  const panelOpen = useDocumentSettings((s) => s.panelOpen);
  const set = useDocumentSettings((s) => s.set);

  useEditorShortcuts(editor);

  return (
    <Tabs
      value={ribbonTab}
      onValueChange={(value: RibbonTab) => set({ ribbonTab: value })}
      className="flex h-full min-h-0 flex-col gap-0 contain-inline-size"
    >
      <header className="flex items-center gap-2 border-b border-border px-3 pt-2">
        {layout.sidebarToggle && (
          <>
            <SidebarTrigger />
            <Separator
              orientation="vertical"
              className="data-vertical:h-5 data-vertical:self-center"
            />
          </>
        )}
        <div className="flex items-center gap-0.5 pb-2">
          <ToolbarButton
            label="Undo"
            icon={IconArrowBackUp}
            shortcut={["Z"]}
            disabled={!snapshot.canUndo}
            onClick={() => editor.chain().focus().undo().run()}
          />
          <ToolbarButton
            label="Redo"
            icon={IconArrowForwardUp}
            shortcut={["Shift", "Z"]}
            disabled={!snapshot.canRedo}
            onClick={() => editor.chain().focus().redo().run()}
          />
        </div>
        <TabsList variant="line" className="h-10 min-w-0 self-end">
          {RIBBON_TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="px-3">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="ml-auto flex items-center gap-2 pb-2">
          <SaveIndicator status={status} />
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={panelOpen ? "Hide properties panel" : "Show properties panel"}
                  aria-pressed={panelOpen}
                  onClick={() => set({ panelOpen: !panelOpen })}
                  className="hidden lg:inline-flex"
                />
              }
            >
              {panelOpen ? <IconLayoutSidebarRightFilled /> : <IconLayoutSidebarRight />}
            </TooltipTrigger>
            <TooltipContent>
              Properties panel
              <ShortcutKeys keys={["Shift", "P"]} />
            </TooltipContent>
          </Tooltip>
        </div>
      </header>

      <Ribbon editor={editor} snapshot={snapshot} />

      {status === "error" && (
        <Alert variant="destructive" className="rounded-none border-x-0 border-t-0">
          <IconAlertTriangle />
          <AlertTitle>Your latest changes aren't saved</AlertTitle>
          <AlertDescription>
            This device's storage refused the document. It may be full.
          </AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={retrySave}>
              Try again
            </Button>
          </AlertAction>
        </Alert>
      )}

      <div className="flex min-h-0 flex-1">
        <DocumentCanvas editor={editor} snapshot={snapshot} />
        {panelOpen && (
          <aside
            aria-label="Properties"
            className="hidden w-72 shrink-0 border-l border-border bg-background lg:block"
          >
            <PropertiesPanel editor={editor} snapshot={snapshot} savedAt={savedAt} />
          </aside>
        )}
      </div>
    </Tabs>
  );
}

function Ribbon({ editor, snapshot }: { editor: Editor; snapshot: EditorSnapshot }) {
  return (
    <div className="border-b border-border bg-background">
      {RIBBON_TABS.map((tab) => (
        <TabsContent
          key={tab.id}
          value={tab.id}
          className="flex h-24 items-stretch gap-3 overflow-hidden px-3 py-2"
        >
          {tab.id === "home" && <HomeTab editor={editor} snapshot={snapshot} />}
          {tab.id === "insert" && <InsertTab editor={editor} snapshot={snapshot} />}
          {tab.id === "design" && <DesignTab />}
          {tab.id === "layout" && <LayoutTab />}
          {tab.id === "view" && <ViewTab />}
        </TabsContent>
      ))}
    </div>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  switch (status) {
    case "saving":
      return (
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Spinner className="size-3.5" />
          Saving…
        </span>
      );
    case "saved":
      return (
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span aria-hidden className="size-2 rounded-full bg-success" />
          Saved
        </span>
      );
    case "error":
      return (
        <span className="flex items-center gap-1.5 text-sm text-destructive">
          <IconAlertTriangle className="size-3.5" />
          Not saved
        </span>
      );
  }
}

/** The gray desk with the page on it, plus the floating status bar. */
function DocumentCanvas({ editor, snapshot }: { editor: Editor; snapshot: EditorSnapshot }) {
  const zoom = useDocumentSettings((s) => s.zoom);
  const themeId = useDocumentSettings((s) => s.themeId);
  const spacingId = useDocumentSettings((s) => s.paragraphSpacing);
  const statusBarVisible = useDocumentSettings((s) => s.statusBarVisible);
  const set = useDocumentSettings((s) => s.set);
  const page = usePageGeometry();
  const printableHeight = page.height - page.marginY * 2;
  const { pages, currentPage } = usePageCount(editor, printableHeight, zoom);

  const theme = DOCUMENT_THEMES.find((t) => t.id === themeId) ?? DOCUMENT_THEMES[0];
  const spacing = PARAGRAPH_SPACINGS.find((s) => s.id === spacingId) ?? PARAGRAPH_SPACINGS[1];
  const paperHeight = pages * printableHeight + page.marginY * 2;

  const paperStyle = {
    width: page.width,
    minHeight: paperHeight,
    padding: `${page.marginY}px ${page.marginX}px`,
    transform: `scale(${zoom})`,
    "--doc-heading-color": theme?.headingColor,
    "--doc-heading-font": theme?.headingFont,
    "--doc-body-font": theme?.bodyFont,
    "--doc-paragraph-spacing": spacing.value,
  } as CSSProperties;

  return (
    <div className="relative flex min-w-0 flex-1 flex-col bg-muted">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-w-fit justify-center p-8 pb-20">
          {/* Reserve the scaled size so scrolling matches what is drawn. */}
          <div
            className="shrink-0"
            style={{ width: page.width * zoom, height: paperHeight * zoom }}
          >
            <div
              className="relative origin-top-left rounded-sm border border-border bg-card shadow-sm"
              style={paperStyle}
            >
              {Array.from({ length: pages - 1 }, (_, index) => (
                <div
                  key={index}
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border"
                  style={{ top: page.marginY + (index + 1) * printableHeight }}
                >
                  <span className="absolute top-1 right-3 text-xs text-muted-foreground tabular-nums">
                    Page {index + 2}
                  </span>
                </div>
              ))}
              <EditorContent editor={editor} className="h-full" />
            </div>
          </div>
        </div>
      </ScrollArea>

      {statusBarVisible && (
        <div className="absolute right-4 bottom-4 flex items-center gap-1 rounded-full border border-border bg-popover py-1 pr-1 pl-3 text-sm text-popover-foreground shadow-sm">
          <span className="tabular-nums">
            Page {currentPage} of {pages} · {formatNumber(snapshot.words)}{" "}
            {snapshot.words === 1 ? "word" : "words"}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="sm" className="rounded-full tabular-nums" />}
            >
              {formatPercent(zoom)}
              <IconChevronDown data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-32">
              <DropdownMenuRadioGroup
                value={String(zoom)}
                onValueChange={(value: string) => set({ zoom: Number(value) })}
              >
                {ZOOM_LEVELS.map((level) => (
                  <DropdownMenuRadioItem key={level} value={String(level)} className="tabular-nums">
                    {formatPercent(level)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}

/** ⌘⇧P toggles the panel; editor actions are also listed in the ⌘K palette. */
function useEditorShortcuts(editor: Editor) {
  const set = useDocumentSettings((s) => s.set);
  const zoomBy = useDocumentSettings((s) => s.zoomBy);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "p") {
        event.preventDefault();
        const { panelOpen } = useDocumentSettings.getState();
        set({ panelOpen: !panelOpen });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [set]);

  useRegisterCommands("editor", {
    heading: "Editor",
    commands: [
      {
        id: "editor-toggle-panel",
        label: "Toggle properties panel",
        icon: IconLayoutSidebarRight,
        shortcut: <ShortcutKeys keys={["Shift", "P"]} />,
        run: () => set({ panelOpen: !useDocumentSettings.getState().panelOpen }),
      },
      {
        id: "editor-insert-table",
        label: "Insert table",
        icon: IconTable,
        keywords: ["grid", "rows", "columns"],
        run: () =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      },
      { id: "editor-zoom-in", label: "Zoom in", icon: IconZoomIn, run: () => zoomBy(1) },
      { id: "editor-zoom-out", label: "Zoom out", icon: IconZoomOut, run: () => zoomBy(-1) },
      {
        id: "editor-zoom-reset",
        label: "Reset zoom",
        icon: IconZoomReset,
        run: () => set({ zoom: 1 }),
      },
    ],
  });
}

function EditorSkeleton() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-3 py-2">
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-72" />
        <Skeleton className="ml-auto h-7 w-24" />
      </div>
      <div className="flex h-24 gap-3 border-b border-border p-3">
        <Skeleton className="h-full w-80" />
        <Skeleton className="h-full w-56" />
        <Skeleton className="h-full flex-1" />
      </div>
      <div className="flex flex-1 justify-center bg-muted p-8">
        <Skeleton className="h-full w-full max-w-3xl bg-card" />
      </div>
    </div>
  );
}
