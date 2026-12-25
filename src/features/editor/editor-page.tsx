import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconFileTypeDocx,
  IconFileTypePdf,
  IconFileImport,
  IconFolderOpen,
  IconLayoutBottombar,
  IconLayoutNavbar,
  IconLayoutSidebarRight,
  IconLayoutSidebarRightFilled,
  IconMessageCircle,
  IconMinus,
  IconNumbers,
  IconPageBreak,
  IconPlus,
  IconPrinter,
  IconReplace,
  IconSearch,
  IconTable,
  IconZoomIn,
  IconZoomOut,
  IconZoomReset,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { EditorContent } from "@tiptap/react";
import { cn } from "cn";
import { useEffect, useMemo, useRef, type CSSProperties, type RefObject } from "react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useRegisterCommands } from "@/hooks/use-command-registry";
import { useUserSettings } from "@/hooks/use-user-settings";
import { formatNumber, formatPercent } from "@/lib/format";
import { isInDialog } from "@/lib/keyboard";

import "./editor.css";
import { ZOOM_LEVELS } from "./document-presets";
import { bandLabel, marginBands, pageVariant, textVariant, type Band } from "./header-footer";
import { HeaderFooterTab } from "./header-footer-tab";
import { MarginBandEditor } from "./margin-band-editor";
import { pageSections } from "./page-sections";
import { useHeaderFooterEditing } from "./use-header-footer-editing";
import { HomeTab } from "./home-tab";
import { InsertTab } from "./insert-tab";
import { FileBar, ReplaceDocumentDialog } from "./file-bar";
import { FindBar, openFindBar } from "./find-bar";
import { DesignTab, LayoutTab, ViewTab } from "./page-tabs";
import { PageBackground } from "./page-background";
import { PageMarginBand } from "./page-margin-band";
import { PropertiesPanel } from "./properties-panel";
import { ShortcutKeys, ToolbarButton } from "./ribbon-controls";
import { SettingsTab } from "./settings-tab";
import { useDocumentEditor, type SaveStatus } from "./use-document-editor";
import { useDocumentPrint } from "./use-document-print";
import {
  useDocumentSettings,
  useDocumentVariables,
  useHeaderFooter,
  type RibbonTab,
} from "./use-document-settings";
import { useWordFiles, type WordFiles } from "./use-word-files";
import { useEditorSnapshot, useFormatTarget, type EditorSnapshot } from "./use-editor-snapshot";
import { pageIndexAt, usePageLayout, type PageBox, type PageLayout } from "./use-page-layout";
import { usePageGeometry, type PageGeometry } from "./use-page-geometry";
import { usePageOrientation, type PageOrientation } from "./use-page-orientation";

const RIBBON_TABS: { id: RibbonTab; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "insert", label: "Insert" },
  { id: "design", label: "Design" },
  { id: "layout", label: "Layout" },
  { id: "view", label: "View" },
  { id: "settings", label: "Settings" },
];

const HEADER_FOOTER_TAB = { id: "header-footer", label: "Header & Footer" } as const;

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
  const snapshot = useEditorSnapshot(editor);
  const storedTab = useDocumentSettings((s) => s.ribbonTab);
  // Older saved settings may still point at the removed "file" tab.
  // The Header & Footer tab is there only while editing one.
  const editingBand = useHeaderFooterEditing((s) => s.editing !== null);
  const tabs = editingBand ? [...RIBBON_TABS, HEADER_FOOTER_TAB] : RIBBON_TABS;
  const ribbonTab = tabs.some((tab) => tab.id === storedTab) ? storedTab : "home";
  const panelOpen = useDocumentSettings((s) => s.panelOpen);
  const set = useDocumentSettings((s) => s.set);
  const statusBarVisible = useDocumentSettings((s) => s.statusBarVisible);
  const page = usePageGeometry();
  const layout = usePageLayout(editor, page);
  const pages = layout.pages.length;
  const orientation = usePageOrientation(editor, layout);

  const sections = useMemo(
    () =>
      pageSections(
        editor.state.doc,
        page.orientation,
        layout.pages.map((sheet) => sheet.startPos),
      ),
    [editor, layout.pages, page.orientation],
  );
  useCloseHeaderFooter(editor);

  const print = useDocumentPrint(editor);
  const word = useWordFiles(editor);
  useEditorShortcuts(editor, print, word, layout.currentPage);

  return (
    <Tabs
      value={ribbonTab}
      onValueChange={(value: RibbonTab) => set({ ribbonTab: value })}
      className="flex h-full min-h-0 flex-col gap-0 contain-inline-size"
    >
      <header className="flex items-center gap-2 border-b border-border px-3 pt-2 select-none">
        <UndoRedoButtons editor={editor} snapshot={snapshot} />
        <TabsList variant="line" className="h-10 min-w-0 self-end">
          {tabs.map((tab) => (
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

      <Ribbon
        tabs={tabs}
        editor={editor}
        snapshot={snapshot}
        orientation={orientation}
        currentPage={layout.currentPage}
        sections={sections}
      />
      <FileBar onPrint={(target) => void print(target)} word={word} />
      <ReplaceDocumentDialog word={word} />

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

      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel id="document" minSize={320}>
          <div className="relative h-full">
            <DocumentCanvas editor={editor} page={page} layout={layout} sections={sections} />
            <FindBar editor={editor} />
          </div>
        </ResizablePanel>
        {panelOpen && (
          <>
            <ResizableHandle withHandle />
            <ResizablePanel id="properties" defaultSize={288} minSize={240} maxSize={480}>
              <aside aria-label="Properties" className="h-full bg-background">
                <PropertiesPanel
                  editor={editor}
                  snapshot={snapshot}
                  savedAt={savedAt}
                  orientation={orientation}
                  currentPage={layout.currentPage}
                />
              </aside>
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
      {statusBarVisible && (
        <StatusBar
          currentPage={layout.currentPage}
          pages={pages}
          words={snapshot.words}
          characters={snapshot.characters}
        />
      )}
    </Tabs>
  );
}

function Ribbon({
  tabs,
  editor,
  snapshot,
  orientation,
  currentPage,
  sections,
}: {
  tabs: { id: RibbonTab; label: string }[];
  editor: Editor;
  snapshot: EditorSnapshot;
  orientation: PageOrientation;
  currentPage: number;
  sections: number[];
}) {
  return (
    <div className="border-b border-border bg-background">
      {tabs.map((tab) => (
        <TabsContent
          key={tab.id}
          value={tab.id}
          className="flex h-24 items-stretch gap-3 overflow-hidden px-3 py-2"
        >
          {tab.id === "home" && <HomeTab editor={editor} snapshot={snapshot} />}
          {tab.id === "insert" && (
            <InsertTab editor={editor} snapshot={snapshot} currentPage={currentPage} />
          )}
          {tab.id === "design" && <DesignTab />}
          {tab.id === "layout" && <LayoutTab orientation={orientation} />}
          {tab.id === "view" && <ViewTab />}
          {tab.id === "settings" && <SettingsTab />}
          {tab.id === "header-footer" && <HeaderFooterTab sections={sections} />}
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

const BANDS: Band[] = ["header", "footer"];

/** The gray desk with the pages on it. */
function DocumentCanvas({
  editor,
  page,
  layout,
  sections,
}: {
  editor: Editor;
  page: PageGeometry;
  layout: PageLayout;
  /** The section number of every page. */
  sections: number[];
}) {
  const zoom = useDocumentSettings((s) => s.zoom);
  const variables = useDocumentVariables();
  const watermark = useDocumentSettings((s) => s.watermark);
  const border = useDocumentSettings((s) => s.pageBorder);
  const headerFooter = useHeaderFooter();
  const lines = marginBands(headerFooter);
  const editing = useHeaderFooterEditing((s) => s.editing);
  const showDocumentText = useHeaderFooterEditing((s) => s.showDocumentText);
  const sheetsRef = useRef<HTMLDivElement>(null);
  const { pages, width } = layout;
  const lastPage = pages[pages.length - 1];
  const totalHeight = lastPage ? lastPage.top + lastPage.height : page.height;
  // The document can get shorter while editing, e.g. with smaller margins.
  const editedPage = editing ? Math.min(editing.page, pages.length) : 0;
  useBandDoubleClick(sheetsRef, layout, page, zoom);

  return (
    <div className="flex h-full min-w-0 flex-col bg-muted">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex min-w-fit justify-center p-8">
          {/* Reserve the scaled size so scrolling matches what is drawn. */}
          <div className="shrink-0" style={{ width: width * zoom, height: totalHeight * zoom }}>
            <div
              ref={sheetsRef}
              className="relative origin-top-left"
              style={
                {
                  width,
                  minHeight: totalHeight,
                  transform: `scale(${zoom})`,
                  ...variables,
                } as CSSProperties
              }
            >
              {/* One sheet per page, centered; the text flows over them, pushed past the gaps. */}
              {pages.map((sheet, index) => {
                const number = index + 1;
                const editedHere = editedPage === number;
                return (
                  <div
                    key={sheet.top}
                    aria-hidden={!editedHere}
                    className="absolute rounded-sm border border-border bg-(--doc-page-color) shadow-sm"
                    style={{
                      top: sheet.top,
                      left: (width - sheet.width) / 2,
                      width: sheet.width,
                      height: sheet.height,
                    }}
                  >
                    <PageBackground
                      width={sheet.width}
                      height={sheet.height}
                      watermark={watermark}
                      border={border}
                    />
                    {BANDS.map((band) => {
                      const line = lines[pageVariant(number)][band];
                      const box = {
                        height: band === "header" ? page.marginTop : page.marginBottom,
                        marginLeft: page.marginLeft,
                        marginRight: page.marginRight,
                        distanceMm:
                          band === "header"
                            ? headerFooter.headerFromTopMm
                            : headerFooter.footerFromBottomMm,
                      };
                      const shared = {
                        band,
                        page: number,
                        pages: pages.length,
                        settings: headerFooter,
                        box,
                      };
                      if (editedHere && editing?.band === band)
                        return (
                          <MarginBandEditor
                            key={`${band}-${textVariant(headerFooter, pageVariant(number))}`}
                            {...shared}
                          />
                        );
                      return line && <PageMarginBand key={band} line={line} {...shared} />;
                    })}
                  </div>
                );
              })}
              {/* The widest pages' margins; narrower sections are inset further (page-layout.ts). */}
              <EditorContent
                editor={editor}
                // Locked while a header or footer is edited.
                inert={editing !== null}
                className={cn(
                  "relative flex flex-col transition",
                  editing && (showDocumentText ? "opacity-30" : "opacity-0"),
                )}
                style={{
                  padding: `${page.marginTop}px ${page.marginRight}px ${page.marginBottom}px ${page.marginLeft}px`,
                  minHeight: totalHeight,
                }}
              />
              {/* As in Word, editing one header or footer marks them all, on every page. */}
              {editing &&
                pages.flatMap((sheet, index) =>
                  BANDS.map((band) => (
                    <BandMarker
                      key={`${band}-${sheet.top}`}
                      band={band}
                      active={editing.band === band && editedPage === index + 1}
                      sheet={sheet}
                      left={(width - sheet.width) / 2}
                      margin={band === "header" ? page.marginTop : page.marginBottom}
                      label={bandLabel(headerFooter, band, index + 1)}
                      section={sections[index] ?? 1}
                    />
                  )),
                )}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}

/** The line between a header or footer and the text, with its name; stronger when it is the one edited. */
function BandMarker({
  band,
  active,
  sheet,
  left,
  margin,
  label,
  section,
}: {
  band: Band;
  active: boolean;
  sheet: PageBox;
  left: number;
  margin: number;
  label: string;
  section: number;
}) {
  const isHeader = band === "header";
  return (
    <div
      aria-hidden={!active}
      className={cn(
        "pointer-events-none absolute z-10 border-t border-dashed border-primary",
        !active && "opacity-60",
      )}
      style={{
        left,
        width: sheet.width,
        top: sheet.top + (isHeader ? margin : sheet.height - margin),
      }}
    >
      <span
        className={cn(
          "absolute left-2 bg-primary px-2 py-0.5 text-xs text-primary-foreground",
          isHeader ? "top-0 rounded-b-sm" : "bottom-full rounded-t-sm",
        )}
      >
        {label} · Section {formatNumber(section)}
        {section > 1 && " · Same as previous"}
      </span>
    </div>
  );
}

/** Double-click a page's top or bottom margin to edit its header or footer; elsewhere closes it. */
function useBandDoubleClick(
  sheets: RefObject<HTMLDivElement | null>,
  layout: PageLayout,
  { marginTop, marginBottom }: PageGeometry,
  zoom: number,
) {
  useEffect(() => {
    const element = sheets.current;
    if (!element) return;
    const onDoubleClick = (event: MouseEvent) => {
      const y = (event.clientY - element.getBoundingClientRect().top) / zoom;
      const index = pageIndexAt(layout.pages, y);
      const sheet = layout.pages[index];
      if (!sheet) return;
      const { editing, start, close } = useHeaderFooterEditing.getState();
      const inSheet = y - sheet.top;
      const band =
        inSheet < marginTop
          ? "header"
          : inSheet > sheet.height - marginBottom && inSheet <= sheet.height
            ? "footer"
            : null;
      if (!band) close();
      // In the band being edited, a double-click selects a word.
      else if (editing?.band !== band || editing.page !== index + 1) start(band, index + 1);
    };
    element.addEventListener("dblclick", onDoubleClick);
    return () => element.removeEventListener("dblclick", onDoubleClick);
  }, [sheets, layout, marginTop, marginBottom, zoom]);
}

/** Undo and Redo, for the header or footer while one is edited, or else for the document. */
function UndoRedoButtons({ editor, snapshot }: { editor: Editor; snapshot: EditorSnapshot }) {
  const target = useFormatTarget(editor, snapshot);
  const { canUndo, canRedo } = target.snapshot;

  return (
    <div className="flex items-center gap-0.5 pb-2">
      <ToolbarButton
        label="Undo"
        icon={IconArrowBackUp}
        shortcut={["Z"]}
        disabled={!canUndo}
        onClick={() => target.editor.chain().focus().undo().run()}
      />
      <ToolbarButton
        label="Redo"
        icon={IconArrowForwardUp}
        shortcut={["Shift", "Z"]}
        disabled={!canRedo}
        onClick={() => target.editor.chain().focus().redo().run()}
      />
    </div>
  );
}

/** Ends header and footer editing when the document is used, and gives the document the focus. */
function useCloseHeaderFooter(editor: Editor) {
  const editing = useHeaderFooterEditing((s) => s.editing !== null);
  useEffect(() => {
    if (!editing) return;
    const { close } = useHeaderFooterEditing.getState();
    // E.g. Bold on the Home tab or a search match; page layout updates do none of these.
    const onTransaction = ({ transaction: tr }: { transaction: Transaction }) => {
      if (tr.docChanged || tr.selectionSet || tr.storedMarksSet) close();
    };
    editor.on("transaction", onTransaction);
    return () => {
      editor.off("transaction", onTransaction);
      if (!editor.isDestroyed) editor.commands.focus(null, { scrollIntoView: false });
    };
  }, [editor, editing]);
  // Leaving the page ends it too.
  useEffect(() => () => useHeaderFooterEditing.getState().close(), []);
}

/**
 * Word's status bar: where you are and how long the document is on the left, zoom on the right
 * (out, slider, in, and the level, which opens the zoom presets).
 */
function StatusBar({
  currentPage,
  pages,
  words,
  characters,
}: {
  currentPage: number;
  pages: number;
  words: number;
  characters: number;
}) {
  const zoom = useDocumentSettings((s) => s.zoom);
  const set = useDocumentSettings((s) => s.set);
  const zoomBy = useDocumentSettings((s) => s.zoomBy);
  // The slider steps through the presets; a zoom between presets sits at the nearest one.
  const zoomIndex = ZOOM_LEVELS.reduce(
    (best, level, index) =>
      Math.abs(level - zoom) < Math.abs((ZOOM_LEVELS[best] ?? 1) - zoom) ? index : best,
    0,
  );

  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t border-border bg-background px-3 text-xs text-muted-foreground">
      <span className="tabular-nums">
        Page {formatNumber(currentPage)} of {formatNumber(pages)}
      </span>
      <span className="tabular-nums">
        {formatNumber(words)} {words === 1 ? "word" : "words"}
      </span>
      <span className="hidden tabular-nums md:inline">
        {formatNumber(characters)} {characters === 1 ? "character" : "characters"}
      </span>
      <div className="ml-auto flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Zoom out"
                disabled={zoomIndex === 0 && zoom <= (ZOOM_LEVELS[0] ?? zoom)}
                onClick={() => zoomBy(-1)}
              />
            }
          >
            <IconMinus />
          </TooltipTrigger>
          <TooltipContent>Zoom out</TooltipContent>
        </Tooltip>
        <Slider
          aria-label="Zoom"
          className="data-horizontal:w-28"
          min={0}
          max={ZOOM_LEVELS.length - 1}
          step={1}
          value={zoomIndex}
          onValueChange={(value) => {
            const index = Array.isArray(value) ? value[0] : value;
            const level = ZOOM_LEVELS[index ?? zoomIndex];
            if (level !== undefined) set({ zoom: level });
          }}
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Zoom in"
                disabled={
                  zoomIndex === ZOOM_LEVELS.length - 1 &&
                  zoom >= (ZOOM_LEVELS[ZOOM_LEVELS.length - 1] ?? zoom)
                }
                onClick={() => zoomBy(1)}
              />
            }
          >
            <IconPlus />
          </TooltipTrigger>
          <TooltipContent>Zoom in</TooltipContent>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="xs" className="w-12 tabular-nums" />}
          >
            {formatPercent(zoom)}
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
    </footer>
  );
}

/** ⌘⇧P toggles the panel (⌘P prints, see useDocumentPrint); editor actions are also listed in the ⌘K palette. */
function useEditorShortcuts(
  editor: Editor,
  print: (target: "printer" | "pdf") => Promise<void>,
  word: WordFiles,
  currentPage: number,
) {
  const set = useDocumentSettings((s) => s.set);
  const zoomBy = useDocumentSettings((s) => s.zoomBy);

  const openWord = useRef(word.importWord);
  const openPdf = useRef(word.importPdf);
  useEffect(() => {
    openWord.current = word.importWord;
    openPdf.current = word.importPdf;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || isInDialog(event)) return;
      const key = event.key.toLowerCase();
      if (event.shiftKey && key === "p") {
        event.preventDefault();
        const { panelOpen } = useDocumentSettings.getState();
        set({ panelOpen: !panelOpen });
      } else if (key === "o") {
        event.preventDefault();
        void (event.shiftKey ? openPdf : openWord).current();
      } else if (key === "f" && !event.shiftKey) {
        event.preventDefault();
        openFindBar(editor, false);
      } else if (key === "h" && event.shiftKey) {
        // ⌘H hides the app on macOS, so Replace is ⌘⇧H (Ctrl+Shift+H elsewhere).
        event.preventDefault();
        openFindBar(editor, true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor, set]);

  useRegisterCommands("editor", {
    heading: "Editor",
    commands: [
      {
        id: "editor-print",
        label: "Print document",
        icon: IconPrinter,
        shortcut: <ShortcutKeys keys={["P"]} />,
        run: () => void print("printer"),
      },
      {
        id: "editor-open-word",
        label: "Open Word file",
        icon: IconFolderOpen,
        keywords: ["import", "docx"],
        shortcut: <ShortcutKeys keys={["O"]} />,
        run: () => void word.importWord(),
      },
      {
        id: "editor-open-pdf",
        label: "Open PDF",
        icon: IconFileImport,
        keywords: ["import", "pdf", "edit"],
        shortcut: <ShortcutKeys keys={["Shift", "O"]} />,
        run: () => void word.importPdf(),
      },
      {
        id: "editor-export-word",
        label: "Export to Word (.docx)",
        icon: IconFileTypeDocx,
        keywords: ["download", "save", "docx"],
        run: () => void word.exportWord(),
      },
      {
        id: "editor-save-pdf",
        label: "Save as PDF",
        icon: IconFileTypePdf,
        keywords: ["export", "download"],
        run: () => void print("pdf"),
      },
      {
        id: "editor-find",
        label: "Find in document",
        icon: IconSearch,
        keywords: ["search", "find"],
        shortcut: <ShortcutKeys keys={["F"]} />,
        run: () => openFindBar(editor, false),
      },
      {
        id: "editor-replace",
        label: "Find and replace",
        icon: IconReplace,
        keywords: ["search", "substitute"],
        shortcut: <ShortcutKeys keys={["Shift", "H"]} />,
        run: () => openFindBar(editor, true),
      },
      {
        id: "editor-toggle-panel",
        label: "Toggle properties panel",
        icon: IconLayoutSidebarRight,
        shortcut: <ShortcutKeys keys={["Shift", "P"]} />,
        run: () => set({ panelOpen: !useDocumentSettings.getState().panelOpen }),
      },
      {
        id: "editor-toggle-tooltips",
        label: "Toggle tooltips",
        icon: IconMessageCircle,
        keywords: ["settings", "hints", "help"],
        run: () => {
          const settings = useUserSettings.getState();
          settings.set({ tooltipsEnabled: !settings.tooltipsEnabled });
        },
      },
      {
        id: "editor-insert-table",
        label: "Insert table",
        icon: IconTable,
        keywords: ["grid", "rows", "columns"],
        run: () =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      },
      {
        id: "editor-page-break",
        label: "Insert page break",
        icon: IconPageBreak,
        keywords: ["new page"],
        shortcut: <ShortcutKeys keys={["Enter"]} />,
        run: () => editor.chain().focus().setPageBreak().run(),
      },
      {
        id: "editor-edit-header",
        label: "Edit header",
        icon: IconLayoutNavbar,
        keywords: ["top", "margin"],
        run: () => useHeaderFooterEditing.getState().start("header", currentPage),
      },
      {
        id: "editor-edit-footer",
        label: "Edit footer",
        icon: IconLayoutBottombar,
        keywords: ["bottom", "margin"],
        run: () => useHeaderFooterEditing.getState().start("footer", currentPage),
      },
      {
        id: "editor-page-numbers",
        label: "Toggle page numbers",
        icon: IconNumbers,
        keywords: ["footer", "header", "numbering"],
        run: () =>
          set({
            pageNumbers:
              useDocumentSettings.getState().pageNumbers === "none" ? "bottom-center" : "none",
          }),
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
      <div className="flex gap-2 border-b border-border px-3 py-1">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-7 w-16" />
      </div>
      <div className="flex flex-1 justify-center bg-muted p-8">
        <Skeleton className="h-full w-full max-w-3xl bg-card" />
      </div>
    </div>
  );
}
