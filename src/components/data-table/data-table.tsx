import {
  flexRender,
  type Column,
  type ColumnDef,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type Header,
  type Row,
  type Table as TanstackTable,
  type VisibilityState,
} from "@tanstack/react-table";
import { IconAlertCircle, IconRefresh } from "@tabler/icons-react";
import { useVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import { cn } from "cn";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";

import {
  BODY_CELL_CLASS,
  FOOT_CELL_CLASS,
  HEAD_CELL_CLASS,
  TABLE_CLASS,
} from "@/components/data-table/data-table-classes";
import { useDataTableCommands } from "@/components/data-table/data-table-commands";
import { DataTableEmpty } from "@/components/data-table/data-table-empty";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { DataTableResizeHandle } from "@/components/data-table/data-table-resize-handle";
import { DataTableSelectionBanner } from "@/components/data-table/data-table-selection-banner";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTableKeyboard } from "@/hooks/use-table-keyboard";
import type { Density } from "@/lib/data-table/types";

const DENSITY_CELL_CLASS: Record<Density, string> = {
  compact: "py-1",
  default: "py-2",
  comfortable: "py-3",
};

/** Row height per density until a row has been measured (see DataTableBody). */
const ROW_HEIGHT_ESTIMATE: Record<Density, number> = { compact: 37, default: 45, comfortable: 53 };
/** The sticky header (`TableHead` is h-10): rows start below it and must not scroll under it. */
const HEADER_HEIGHT = 40;
/** With `virtualize="auto"`, pages with more rows than this render only what's on screen. */
const VIRTUALIZE_AFTER = 100;

const ALIGN_CLASS = { left: "text-left", center: "text-center", right: "text-right" } as const;

// Pinned cells sit over scrolled content, so they need an opaque background that follows the row.
const PINNED_CELL_CLASS =
  "sticky z-1 bg-card group-hover/row:bg-muted group-data-[context=open]/row:bg-muted group-data-[state=selected]/row:bg-muted";
// Browsers paint neither outlines on <tr> nor shadows on collapsed-border cells, so each cell
// draws its part of the keyboard focus ring in a ::before overlay (outer sides on the ends).
const FOCUS_RING_CELL_CLASS =
  "relative group-focus-visible/row:before:pointer-events-none group-focus-visible/row:before:absolute group-focus-visible/row:before:inset-0 group-focus-visible/row:before:border-y-2 group-focus-visible/row:before:border-ring group-focus-visible/row:first:before:border-l-2 group-focus-visible/row:last:before:border-r-2";
const PINNED_EDGE_LEFT_CLASS =
  "after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-border";
const PINNED_EDGE_RIGHT_CLASS =
  "after:absolute after:inset-y-0 after:left-0 after:w-px after:bg-border";

interface DataTableProps<TData> {
  table: TanstackTable<TData>;
  /** Toolbar(s) above the grid. */
  children?: ReactNode;
  /** Shows skeleton rows while there are no rows yet. Server mode: from the fetcher. */
  isLoading?: boolean;
  /** Replaces the rows with an error and a retry button. Server mode: from the fetcher. */
  error?: Error | null;
  /** Server mode: refetches by default. */
  onRetry?: () => void;
  /**
   * Render only the rows on screen. "auto" (default) does it for pages of more than 100 rows.
   * Never with `renderSubComponent` (expanded rows have their own height).
   */
  virtualize?: boolean | "auto";
  /** Replaces the default "No results" state. */
  emptyState?: ReactNode;
  /** Floating bar shown on selection (see DataTableActionBar). */
  actionBar?: ReactNode;
  /**
   * Right-click menu items for a row, e.g. `DataTableRowContextMenuItems`. Right-clicking a row
   * targets that row only, like a file manager.
   */
  renderContextMenu?: (row: Row<TData>) => ReactNode;
  /** Double-click or Enter on a row, e.g. to open its details. */
  onRowOpen?: (row: Row<TData>) => void;
  /** Delete / Backspace: the selected rows, or else the focused row. Confirm before deleting. */
  onDeleteRows?: (rows: Row<TData>[]) => void;
  /** Content under an expanded row. Rows expand when `getRowCanExpand` allows it. */
  renderSubComponent?: (row: Row<TData>) => ReactNode;
  pageSizeOptions?: number[];
  /** Adds the table's actions (search, filters, export, views…) to the ⌘K palette under this heading. */
  commandGroup?: string;
  /** Hide the pagination bar, e.g. for short lists. */
  showPagination?: boolean;
  className?: string;
}

function isSized<TData>(column: Column<TData>, sizing: ColumnSizingState) {
  return column.columnDef.size !== undefined || sizing[column.id] !== undefined;
}

/** Width for columns with a set size. Columns without one share the remaining space. */
function sizeStyle<TData>(column: Column<TData>, sizing: ColumnSizingState): CSSProperties {
  return isSized(column, sizing) ? { width: column.getSize() } : {};
}

/**
 * True when every visible column has a set width. A fixed-layout table that is wider than its
 * columns stretches all of them, so a column would render wider than its size and each resize
 * (which starts from the rendered width) would grow it further. A filler cell takes the
 * leftover space instead, so every column renders at exactly its size.
 */
function needsFiller<TData>(table: TanstackTable<TData>, sizing: ColumnSizingState) {
  return table.getVisibleLeafColumns().every((column) => isSized(column, sizing));
}

/** Puts the filler before the right-pinned columns, so they stay at the right edge. */
function withFiller<T extends { column: Pick<Column<unknown>, "getIsPinned"> }>(
  items: T[],
  render: (item: T) => ReactNode,
  filler: ReactNode,
): ReactNode[] {
  const nodes = items.map(render);
  if (!filler) return nodes;
  const index = items.findIndex((item) => item.column.getIsPinned() === "right");
  const at = index === -1 ? nodes.length : index;
  return [...nodes.slice(0, at), filler, ...nodes.slice(at)];
}

function pinnedStyle<TData>(column: Column<TData>): CSSProperties {
  const pinned = column.getIsPinned();
  if (pinned === "left") return { left: column.getStart("left") };
  if (pinned === "right") return { right: column.getAfter("right") };
  return {};
}

function pinnedClass<TData>(column: Column<TData>) {
  const pinned = column.getIsPinned();
  if (!pinned) return undefined;
  return cn(
    PINNED_CELL_CLASS,
    pinned === "left" && column.getIsLastColumn("left") && PINNED_EDGE_LEFT_CLASS,
    pinned === "right" && column.getIsFirstColumn("right") && PINNED_EDGE_RIGHT_CLASS,
  );
}

/** Double-clicks on checkboxes, buttons, links and resize handles belong to them, not the row. */
function isControl(event: MouseEvent) {
  return (event.target as HTMLElement).closest("button, a, input, hr, [role=checkbox]") !== null;
}

function ariaSort<TData>(header: Header<TData, unknown>) {
  if (!header.column.getCanSort()) return undefined;
  const sorted = header.column.getIsSorted();
  return sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none";
}

/**
 * Renders a table built with `useDataTable`: sticky header, pinned columns, density,
 * loading / empty / error states, an optional footer row and pagination.
 * The grid fills its parent's height and scrolls on its own.
 */
interface DataTableRowProps<TData> {
  row: Row<TData>;
  /** Position in the virtual list, when virtualized. */
  index?: number;
  isSelected: boolean;
  isExpanded: boolean;
  isContextOpen: boolean;
  isTabStop: boolean;
  cellClass: string;
  columnCount: number;
  /** Render the filler cell (see `needsFiller`). */
  showFiller: boolean;
  renderSubComponent?: (row: Row<TData>) => ReactNode;
  // Table state the cells' layout reads. Passed so a change re-renders the rows; unused here.
  columns: ColumnDef<TData, unknown>[];
  sizing: ColumnSizingState;
  pinning: ColumnPinningState;
  visibility: VisibilityState;
  order: ColumnOrderState;
}

/**
 * One body row. Memoized: it re-renders only when one of its props changes, so selecting a
 * row, moving focus or opening the context menu re-renders just the rows involved. A row's
 * cells are expected to render from the row (`row.original`, its selection and expansion);
 * new data gives new row objects and re-renders as usual.
 */
function DataTableRowImpl<TData>({
  row,
  index,
  isSelected,
  isExpanded,
  isContextOpen,
  isTabStop,
  cellClass,
  columnCount,
  showFiller,
  renderSubComponent,
  sizing,
}: DataTableRowProps<TData>) {
  return (
    <>
      <TableRow
        data-index={index}
        data-row-id={row.id}
        data-state={isSelected ? "selected" : undefined}
        data-context={isContextOpen ? "open" : undefined}
        aria-selected={row.getCanSelect() ? isSelected : undefined}
        // Rows take focus for keyboard navigation (↑/↓, Space, Enter); see useTableKeyboard.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={isTabStop ? 0 : -1}
        className="group/row outline-none hover:bg-muted focus-visible:bg-muted data-[context=open]:bg-muted"
      >
        {withFiller(
          row.getVisibleCells(),
          (cell) => {
            const { column } = cell;
            return (
              <TableCell
                key={cell.id}
                data-column-id={column.id}
                style={{ ...sizeStyle(column, sizing), ...pinnedStyle(column) }}
                className={cn(
                  cellClass,
                  "truncate",
                  BODY_CELL_CLASS,
                  FOCUS_RING_CELL_CLASS,
                  ALIGN_CLASS[column.columnDef.meta?.align ?? "left"],
                  pinnedClass(column),
                )}
              >
                {flexRender(column.columnDef.cell, cell.getContext())}
              </TableCell>
            );
          },
          showFiller && (
            <TableCell key="filler" aria-hidden className={cn(cellClass, BODY_CELL_CLASS, "p-0")} />
          ),
        )}
      </TableRow>
      {renderSubComponent && isExpanded && (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={columnCount} className="bg-muted/30 p-4 whitespace-normal">
            {renderSubComponent(row)}
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

// `memo` drops the generic; the cast restores it.
const DataTableRow = memo(DataTableRowImpl) as typeof DataTableRowImpl;

interface DataTableBodyProps<TData> {
  table: TanstackTable<TData>;
  rows: Row<TData>[];
  isVirtual: boolean;
  viewportRef: RefObject<HTMLDivElement | null>;
  scrollToIndexRef: RefObject<((index: number) => void) | null>;
  contextRowId: string | null;
  tabStopId: string | null | undefined;
  columnCount: number;
  showFiller: boolean;
  renderSubComponent?: (row: Row<TData>) => ReactNode;
}

/**
 * The body rows. Owns the virtualizer: scrolling re-renders this component (and only the rows
 * that came into view), not the header, toolbar or pagination.
 */
function DataTableBody<TData>({
  table,
  rows,
  isVirtual,
  viewportRef,
  scrollToIndexRef,
  contextRowId,
  tabStopId,
  columnCount,
  showFiller,
  renderSubComponent,
}: DataTableBodyProps<TData>) {
  const { density, columnSizing, columnPinning, columnVisibility, columnOrder } = table.getState();
  const cellClass = DENSITY_CELL_CLASS[density];
  const { columns } = table.options;
  // Rows render at one height (single-line, truncated cells), so one row is measured and every
  // row takes its height. Rows are never measured while scrolling: each measurement forces a
  // layout of the whole table (~5ms in WebKit for 50 rows), once per row that scrolls in. An
  // estimate that's off also makes the virtualizer shift `scrollTop` on the way up, which
  // jitters and stops trackpad momentum.
  const rowHeight = useRef<number | null>(null);
  const getItemKey = useCallback((index: number) => rows[index]?.id ?? index, [rows]);
  // TanStack Virtual returns a mutable instance, like TanStack Table (see useDataTable).
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewportRef.current,
    estimateSize: () => rowHeight.current ?? ROW_HEIGHT_ESTIMATE[density],
    // Stable, so the row offsets aren't recomputed on every scroll frame.
    getItemKey,
    overscan: 10,
    // Render rows that scroll in after the scroll event, not synchronously inside it, so a
    // render never blocks the next scroll frame. The overscan rows cover the short delay.
    // Measured with real trackpad events in WKWebView: ~32ms → ~21ms a frame on 500 rows.
    useFlushSync: false,
    scrollMargin: HEADER_HEIGHT,
    scrollPaddingStart: HEADER_HEIGHT,
    enabled: isVirtual,
  });
  // Measure again when something that sets the row height changes.
  useLayoutEffect(() => {
    if (!isVirtual) return;
    const row = viewportRef.current?.querySelector("tbody tr[data-row-id]");
    const size = row?.getBoundingClientRect().height;
    if (size && size !== rowHeight.current) {
      rowHeight.current = size;
      virtualizer.measure();
    }
  }, [isVirtual, density, columns, columnVisibility, viewportRef, virtualizer]);
  useLayoutEffect(() => {
    scrollToIndexRef.current = (index) => virtualizer.scrollToIndex(index, { behavior: "instant" });
    return () => {
      scrollToIndexRef.current = null;
    };
  }, [scrollToIndexRef, virtualizer]);

  const renderRow = (row: Row<TData>, item?: VirtualItem) => (
    <DataTableRow
      key={row.id}
      row={row}
      index={item?.index}
      isSelected={row.getIsSelected()}
      isExpanded={row.getIsExpanded()}
      isContextOpen={contextRowId === row.id}
      isTabStop={row.id === tabStopId}
      cellClass={cellClass}
      columnCount={columnCount}
      showFiller={showFiller}
      renderSubComponent={renderSubComponent}
      columns={columns}
      sizing={columnSizing}
      pinning={columnPinning}
      visibility={columnVisibility}
      order={columnOrder}
    />
  );

  if (!isVirtual) return rows.map((row) => renderRow(row));

  const items = virtualizer.getVirtualItems();
  // Item offsets include the header (`scrollMargin`); the spacers don't.
  const before = (items[0]?.start ?? HEADER_HEIGHT) - HEADER_HEIGHT;
  const after =
    virtualizer.getTotalSize() - ((items[items.length - 1]?.end ?? HEADER_HEIGHT) - HEADER_HEIGHT);
  // Spacer rows stand in for the rows above and below the screen.
  const spacer = (key: string, height: number) =>
    height > 0 && (
      <tr key={key} aria-hidden style={{ height }}>
        <td colSpan={columnCount} className="p-0" aria-hidden />
      </tr>
    );
  return [
    spacer("before", before),
    ...items.flatMap((item) => {
      const row = rows[item.index];
      return row ? [renderRow(row, item)] : [];
    }),
    spacer("after", after),
  ];
}

export function DataTable<TData>({
  table,
  children,
  isLoading: isLoadingProp,
  error: errorProp,
  onRetry: onRetryProp,
  virtualize = "auto",
  emptyState,
  actionBar,
  renderContextMenu,
  onRowOpen,
  onDeleteRows,
  renderSubComponent,
  pageSizeOptions,
  showPagination = true,
  commandGroup,
  className,
}: DataTableProps<TData>) {
  const server = table.options.meta?.server;
  const isLoading = isLoadingProp ?? server?.isLoading ?? false;
  const error = errorProp ?? server?.error ?? null;
  const onRetry = onRetryProp ?? server?.refetch;
  const isFetching = server?.isFetching === true && !isLoading;
  const density = table.getState().density;
  const sizing = table.getState().columnSizing;
  const rows = table.getRowModel().rows;
  const showFiller = needsFiller(table, sizing);
  // Spans every column, the filler included.
  const columnCount = table.getVisibleLeafColumns().length + (showFiller ? 1 : 0);
  const hasFooter = table
    .getAllLeafColumns()
    .some((column) => column.columnDef.footer !== undefined);
  const cellClass = DENSITY_CELL_CLASS[density];
  // The row the context menu was opened on, so it stays highlighted while the menu is open.
  const [contextRowId, setContextRowId] = useState<string | null>(null);
  const contextRow = contextRowId ? table.getRowModel().rowsById[contextRowId] : undefined;
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const isVirtual =
    !renderSubComponent &&
    (virtualize === true || (virtualize === "auto" && rows.length > VIRTUALIZE_AFTER));
  // Set by DataTableBody, which owns the virtualizer so scrolling re-renders only the body.
  const scrollToIndexRef = useRef<((index: number) => void) | null>(null);

  const focusedRowId = useTableKeyboard({
    table,
    rootRef,
    onOpenRow: onRowOpen,
    onDeleteRows,
    scrollToIndex: isVirtual ? (index) => scrollToIndexRef.current?.(index) : undefined,
  });

  // A new page starts at the top.
  const { pageIndex, pageSize } = table.getState().pagination;
  useEffect(() => {
    viewportRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [pageIndex, pageSize]);
  useDataTableCommands(table, rootRef, commandGroup);
  // Roving tabindex: Tab enters the rows once, at the focused row (or the first).
  const tabStopId = rows.some((row) => row.id === focusedRowId) ? focusedRowId : rows[0]?.id;

  const rowFromEvent = (event: MouseEvent) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>("tr[data-row-id]")?.dataset.rowId;
    return id ? table.getRowModel().rowsById[id] : undefined;
  };

  const fullWidthRow = (content: ReactNode) => (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columnCount} className="p-4 whitespace-normal">
        {content}
      </TableCell>
    </TableRow>
  );

  let body: ReactNode;
  if (error) {
    body = fullWidthRow(
      <Alert variant="destructive">
        <IconAlertCircle />
        <AlertTitle>Couldn't load rows</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
        {onRetry && (
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <IconRefresh data-icon="inline-start" />
              Retry
            </Button>
          </AlertAction>
        )}
      </Alert>,
    );
  } else if (isLoading && rows.length === 0) {
    const skeletonRows = Array.from(
      { length: Math.min(table.getState().pagination.pageSize, 10) },
      (_, index) => `skeleton-${index}`,
    );
    body = skeletonRows.map((key) => (
      <TableRow key={key} className="hover:bg-transparent">
        {withFiller(
          table.getVisibleLeafColumns().map((column) => ({ column })),
          ({ column }) => (
            <TableCell key={column.id} className={cn(cellClass, BODY_CELL_CLASS)}>
              <Skeleton className="h-5 w-full" />
            </TableCell>
          ),
          showFiller && (
            <TableCell key="filler" aria-hidden className={cn(cellClass, BODY_CELL_CLASS, "p-0")} />
          ),
        )}
      </TableRow>
    ));
  } else if (rows.length === 0) {
    body = fullWidthRow(emptyState ?? <DataTableEmpty table={table} />);
  } else {
    body = (
      <DataTableBody
        table={table}
        rows={rows}
        isVirtual={isVirtual}
        viewportRef={viewportRef}
        scrollToIndexRef={scrollToIndexRef}
        contextRowId={contextRowId}
        tabStopId={tabStopId}
        columnCount={columnCount}
        showFiller={showFiller}
        renderSubComponent={renderSubComponent}
      />
    );
  }

  return (
    <div ref={rootRef} className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}>
      {children}
      <DataTableSelectionBanner table={table} />
      {/* The grid is a card, like every other content block (same surface, edge and radius as `Card`). */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <ScrollArea className="min-h-0 flex-1" viewportRef={viewportRef}>
          {/* The grid scrolls in the ScrollArea; the Table wrapper's own overflow would break the sticky header. */}
          {/* No scroll anchoring: virtual rows resize the spacer rows, and Chrome would "keep
              the anchor in place" by jumping the scroll position. Layout containment: the
              ScrollArea measures and restyles its scrollbar on every scroll event, which would
              otherwise lay out the whole table again (100 plain rows scrolled at ~33 fps). */}
          <div
            className="contain-content [overflow-anchor:none] *:data-[slot=table-container]:overflow-visible"
            // Paint containment clips to this box, so it must be as wide as the table.
            style={{ minWidth: table.getTotalSize() }}
          >
            <Table
              data-fetching={isFetching || undefined}
              aria-busy={isFetching || isLoading || undefined}
              // Dim stale rows only if the next page takes a moment, so fast queries don't flicker.
              className={cn(
                TABLE_CLASS,
                "transition-opacity data-fetching:opacity-60 data-fetching:delay-150",
              )}
              style={{ minWidth: table.getTotalSize() }}
              aria-rowcount={table.getRowCount()}
            >
              <TableHeader className="sticky top-0 z-10 bg-card">
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id} className="hover:bg-transparent">
                    {withFiller(
                      headerGroup.headers,
                      (header) => {
                        const { column } = header;
                        return (
                          <TableHead
                            key={header.id}
                            colSpan={header.colSpan}
                            data-column-id={column.id}
                            aria-sort={ariaSort(header)}
                            style={{ ...sizeStyle(column, sizing), ...pinnedStyle(column) }}
                            className={cn(
                              HEAD_CELL_CLASS,
                              ALIGN_CLASS[column.columnDef.meta?.align ?? "left"],
                              column.getIsPinned() ? [pinnedClass(column), "bg-card"] : "relative",
                            )}
                          >
                            {header.isPlaceholder
                              ? null
                              : flexRender(column.columnDef.header, header.getContext())}
                            {!header.isPlaceholder && column.getCanResize() && (
                              <DataTableResizeHandle table={table} header={header} />
                            )}
                          </TableHead>
                        );
                      },
                      showFiller && (
                        <TableHead
                          key="filler"
                          aria-hidden
                          className={cn(HEAD_CELL_CLASS, "p-0")}
                        />
                      ),
                    )}
                  </TableRow>
                ))}
              </TableHeader>
              {renderContextMenu && rows.length > 0 ? (
                <ContextMenu onOpenChange={(open: boolean) => !open && setContextRowId(null)}>
                  <ContextMenuTrigger
                    render={<TableBody />}
                    onContextMenu={(event: MouseEvent) =>
                      setContextRowId(rowFromEvent(event)?.id ?? null)
                    }
                    onDoubleClick={(event: MouseEvent) => {
                      const row = rowFromEvent(event);
                      if (row && !isControl(event)) onRowOpen?.(row);
                    }}
                  >
                    {body}
                  </ContextMenuTrigger>
                  <ContextMenuContent className="w-48">
                    {contextRow && renderContextMenu(contextRow)}
                  </ContextMenuContent>
                </ContextMenu>
              ) : (
                <TableBody
                  // Delegated from the rows; Enter opens the focused row from the keyboard.
                  // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
                  onDoubleClick={(event) => {
                    const row = rowFromEvent(event);
                    if (row && !isControl(event)) onRowOpen?.(row);
                  }}
                >
                  {body}
                </TableBody>
              )}
              {hasFooter && rows.length > 0 && (
                <TableFooter>
                  {table.getFooterGroups().map((footerGroup) => (
                    <TableRow key={footerGroup.id} className="hover:bg-transparent">
                      {withFiller(
                        footerGroup.headers,
                        (footer) => (
                          <TableCell
                            key={footer.id}
                            colSpan={footer.colSpan}
                            style={pinnedStyle(footer.column)}
                            className={cn(
                              cellClass,
                              FOOT_CELL_CLASS,
                              ALIGN_CLASS[footer.column.columnDef.meta?.align ?? "left"],
                              footer.column.getIsPinned() && "sticky z-1 bg-muted",
                            )}
                          >
                            {footer.isPlaceholder
                              ? null
                              : flexRender(footer.column.columnDef.footer, footer.getContext())}
                          </TableCell>
                        ),
                        showFiller && (
                          <TableCell
                            key="filler"
                            aria-hidden
                            className={cn(cellClass, FOOT_CELL_CLASS, "p-0")}
                          />
                        ),
                      )}
                    </TableRow>
                  ))}
                </TableFooter>
              )}
            </Table>
          </div>
        </ScrollArea>
        {actionBar}
      </div>
      {showPagination && <DataTablePagination table={table} pageSizeOptions={pageSizeOptions} />}
    </div>
  );
}
