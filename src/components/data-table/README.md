# Data table

A reusable data table for the POS (TanStack Table v8 + shadcn `ui/` primitives). It covers sorting, three filter styles,
search, selection with an action bar, row menus, column resize/reorder/pin/hide, density, saved
views, export (CSV/JSON through Tauri), keyboard control, virtualization and server mode. It
knows nothing about any one data shape: a table is a columns file plus `useDataTable` plus
`<DataTable>`.

Two screens use it: **Customers** (`src/features/customers/`, the minimal example) and
**Tasks** (`src/features/tasks/`, every feature, with client and server mode).

## Add a table in five minutes

1. **Columns**: one file, built from the helpers in `column-helpers.tsx`. Column ids are
   checked against your row type.

   ```tsx
   // src/features/customers/customers-columns.tsx
   export const CUSTOMER_COLUMNS = [
     selectColumn<Customer>(),
     textColumn<Customer>("name", { label: "Name", size: 180 }),
     badgeColumn<Customer>("tier", {
       label: "Tier",
       options: [
         { value: "member", label: "Member", icon: IconUser },
         { value: "gold", label: "Gold", icon: IconCrown, tone: "warning" },
       ],
     }),
     currencyColumn<Customer>("totalSpent", { label: "Total spent", size: 130 }),
     dateColumn<Customer>("lastVisit", { label: "Last visit" }),
   ];
   ```

   Define columns at module level, or in `useMemo` if they close over handlers.

2. **Hook + component**:

   ```tsx
   export function CustomersPage() {
     const [customers] = useState(() => generateCustomers(250));
     const { table, isReady } = useDataTable<Customer>({
       id: "customers", // unique: keys saved layout, views and export file names
       columns: CUSTOMER_COLUMNS,
       data: customers,
       getRowId: (customer) => customer.id,
       initialState: { sorting: [{ id: "lastVisit", desc: true }] },
     });

     if (!isReady) return <DataTableSkeleton columnCount={CUSTOMER_COLUMNS.length} />;
     return (
       <DataTable table={table} commandGroup="Customers">
         <DataTableToolbar table={table} searchPlaceholder="Search…">
           <DataTableExportMenu table={table} />
         </DataTableToolbar>
       </DataTable>
     );
   }
   ```

   `isReady` turns true once the saved layout has loaded (one async read per session). Render
   the skeleton until then so the default layout doesn't flash.

3. Put the page in a `p-6` flex column with `h-full min-h-0`. The table fills the remaining
   height and scrolls inside itself.

That's it: filters come from each column's `meta.variant`, export from `meta.exportable`, the
⌘K palette from `commandGroup`.

## Column helpers

| Helper                           | Cell                                   | Filter (`meta.variant`)      | Search |
| -------------------------------- | -------------------------------------- | ---------------------------- | ------ |
| `textColumn(key, opts)`          | text, truncated                        | `text` (via the search box)  | yes    |
| `numberColumn(key, {unit?})`     | right-aligned, `tabular-nums`, unit    | `range` slider               | no     |
| `currencyColumn(key, opts)`      | `formatCurrency` (`src/lib/format.ts`) | `range` slider               | no     |
| `dateColumn(key, {dateFormat?})` | date-fns format; hover: relative time  | `dateRange`                  | no     |
| `badgeColumn(key, {options})`    | `Badge` with icon and tone             | `multiSelect` (facet counts) | yes    |
| `booleanColumn(key, {…Label})`   | check / cross with label               | `boolean`                    | no     |
| `selectColumn()`                 | row checkbox; header selects the page  | none (pinned left)           | none   |
| `actionsColumn({onAction})`      | "…" menu (view/edit/duplicate/delete)  | none (pinned right)          | none   |

Shared options: `label` (required), `size`, `enableSorting`, `enableHiding`, `cell` (custom
content from the row), `footer`, `searchable` (overrides the Search column above), `meta`
(merged over the helper's).

Plain `ColumnDef`s work too: set `meta.variant` (and `meta.options` / `meta.range`) to get
filters.

### `ColumnMeta`

| Field                   | Used for                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `label`                 | Header, filter, view-options and export names                                                        |
| `variant`               | Filter UI and operators: `text` `number` `range` `date` `dateRange` `boolean` `select` `multiSelect` |
| `options`               | `{label, value, icon?, tone?}` for select variants and badges                                        |
| `range`, `step`, `unit` | Slider bounds (defaults to the data's min/max), step, suffix ("hrs")                                 |
| `placeholder`, `icon`   | Filter input placeholder and icon                                                                    |
| `align`                 | `left` / `center` / `right` for header and cells                                                     |
| `exportable`            | `false` leaves the column out of exports                                                             |
| `exportValue`           | `(row, value) => string \| number \| null` for export (e.g. a label)                                 |

Operators per variant live in `src/lib/data-table/filter-operators.ts`; their behaviour is in
`filter-fns.ts` (and mirrored in Rust, see Server mode).

## `useDataTable(options)`

| Option                                                                             | Type                          | Notes                                                           |
| ---------------------------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------- |
| `id`                                                                               | `string`                      | Required, unique per table                                      |
| `columns`                                                                          | `ColumnDef<TData>[]`          | Stable reference                                                |
| `data`                                                                             | `TData[]`                     | **Client mode**: all rows, processed in memory                  |
| `fetcher`                                                                          | `DataTableFetcher<TData>`     | **Server mode** instead of `data`; stable reference             |
| `getRowId`                                                                         | `(row) => string`             | Optional in client mode, required in server mode                |
| `initialState`                                                                     | `InitialTableState`           | Sorting, pagination, visibility, pinning, `density`, `filters`… |
| `enableRowSelection`                                                               | `boolean \| (row) => boolean` | Default true                                                    |
| `persist`                                                                          | `boolean`                     | Default true: layout and saved views survive restarts           |
| `getSubRows`, `getRowCanExpand`, `enableMultiSort`, `enableColumnResizing`, `meta` |                               | Passed to TanStack                                              |

Returns `{ table, isReady, isLoading, isFetching, error, refetch }`. The last four only matter
in server mode; `DataTable` already reads them from `table.options.meta.server`.

State that changes the rows (filters, search, sorting, page) lives in a session store per `id`,
so it survives navigating away and back. Layout (visibility, order, sizes, pinning, density,
page size) and saved views are written to `preferences.json` (Tauri store plugin, or
`localStorage` in the browser). Data, filters and selection are never saved, except inside a
saved view.

## `<DataTable>` props

| Prop                            | Notes                                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| `table`                         | From `useDataTable`                                                                             |
| `children`                      | Toolbars, shown above the grid                                                                  |
| `actionBar`                     | Floating bar while rows are selected: `<DataTableActionBar>` + `DataTableActionBarAction`s      |
| `renderContextMenu`             | Right-click items, e.g. `(row) => <DataTableRowContextMenuItems row={row} … />`                 |
| `onRowOpen`                     | Double-click / Enter on a row                                                                   |
| `onDeleteRows`                  | Delete / Backspace (selected rows, else the focused one); confirm with `DataTableConfirmDialog` |
| `renderSubComponent`            | Content under expanded rows (turns virtualization off)                                          |
| `virtualize`                    | `"auto"` (default: pages over 100 rows), `true`, `false`                                        |
| `pageSizeOptions`               | Default `[10, 20, 50, 100]`                                                                     |
| `commandGroup`                  | Registers search, filter, sort, export, views and selection in the ⌘K palette                   |
| `isLoading`, `error`, `onRetry` | Override the server-mode defaults (skeleton rows, inline error + Retry)                         |
| `emptyState`                    | Replaces the default empty state                                                                |
| `showPagination`                | Default true                                                                                    |

## Toolbars and filter styles

| Style    | Compose                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plain    | `<DataTableToolbar table>` : search + one control per filterable column + Sort + View                                                               |
| Advanced | `<DataTableAdvancedToolbar table actions={…}>` with `<DataTableFilterList>` and `<DataTableSortList>` (Notion-style rules, and/or, drag to reorder) |
| Command  | `<DataTableAdvancedToolbar>` with `<DataTableFilterMenu>` (Linear-style: pick a column, then a value)                                               |

Children of `DataTableToolbar` / `actions` of the advanced toolbar sit on the right, e.g.
`DataTableViewsMenu` and `DataTableExportMenu`. The toolbar is a size container: below 48rem
its right-hand buttons show only their icons (names stay for screen readers and tooltips).

## Row actions

`actionsColumn({ onAction, actions?, items?, showShortcuts? })` adds the "…" menu. All rows share
one menu (a Base UI handle mounted in the column header), so rows stay cheap to mount.
`onAction` receives `{ row, variant }`; the screen does the work (open a sheet, confirm,
mutate). Pass the same options to `DataTableRowContextMenuItems` for the right-click menu.

## Server mode

Give `useDataTable` a `fetcher` instead of `data`:

```ts
interface DataTableFetcher<TData> {
  fetchPage(query: DataTableQuery): Promise<DataTablePage<TData>>;
  /** Every matching id, for "select all N matching rows" and bulk actions. */
  fetchIds?(query: DataTableQuery): Promise<string[]>;
}
```

`DataTableQuery` is `{ page (1-based), perPage, sorting, filters, joinOperator, globalFilter,
utcOffsetMinutes }`, with only active filters. `DataTablePage` is `{ rows, pageCount, totalCount,
facets?, ranges? }`, where `facets[columnId][value]` counts drive the faceted filters and
`ranges[columnId]` the sliders. Each column's counts should ignore that column's own filter.

- **Tauri**: `createTauriFetcher({ pageCommand: "get_tasks", idsCommand: "get_task_ids", mapRow })`
  (`src/lib/tauri/data-table-fetcher.ts`). `mapRow` converts what serde sends (e.g. epoch ms to
  `Date`).
- **Anything else**: `createMemoryFetcher({ getRows, getRowId, searchColumns, facetColumns,
  rangeColumns })` runs the same queries in memory (browser fallback, tests).

The previous page stays on screen while the next loads (dimmed after 150 ms). Errors show
inline with Retry and as a toast. Changing filters, search or sorting goes back to page 1.
After a mutation, call `refetch()` (or pass a new fetcher object).

### Rust side

`src-tauri/src/data_table.rs` turns a `DataTableQuery` into SQL for any table described by a
`TableSpec`. The spec **is the allow-list**: unknown columns, operators a column's kind doesn't
support and unsortable columns are rejected. Every value is a bound parameter. A new table:

```rust
const CUSTOMERS: TableSpec = TableSpec {
    from: "customers",
    id_sql: "id",
    tiebreak_sql: "rowid",
    columns: &[
        ColumnSpec { id: "name", sql: "name", kind: ColumnKind::Text, searchable: true, sortable: true, sort_sql: None },
        ColumnSpec { id: "tier", sql: "tier", kind: ColumnKind::Enum, searchable: true, sortable: true, sort_sql: None },
        ColumnSpec { id: "lastVisit", sql: "last_visit", kind: ColumnKind::Date, searchable: false, sortable: true, sort_sql: None },
    ],
};

#[tauri::command]
pub async fn get_customers(db: State<'_, Db>, query: DataTableQuery) -> Result<DataTablePage<Customer>, CommandError> {
    db.with(|conn| Ok(data_table::fetch_page(conn, &CUSTOMERS, SELECT, &query, customer_from_row)?))
}
```

Register the command in `lib.rs`. `src-tauri/src/tasks.rs` is the complete example (lazy
SQLite, seed, bulk update/delete/duplicate). Column kinds: `Text`, `Number`, `Date` (epoch ms),
`Enum` (facet counts), `Boolean` (0/1). Search covers `searchable` columns; keep them in step
with the client columns' `searchable`.

## Keyboard

| Keys                          | Action                                      |
| ----------------------------- | ------------------------------------------- |
| ⌘F / Ctrl F                   | Focus search                                |
| ⇧⌘F, ⇧⌘S                      | Open filters, sort                          |
| ⌘E                            | Export menu                                 |
| ↑ ↓ (⇧ to extend)             | Move between rows (selects with Shift)      |
| Space                         | Toggle the focused row                      |
| Enter                         | `onRowOpen`                                 |
| Delete / Backspace            | `onDeleteRows`                              |
| ⌘A                            | Select the page                             |
| Esc                           | Clear search, then selection                |
| ← → on a column resize handle | Resize; double-click to fit, again to reset |

The page shortcuts (⌘F, ⇧⌘F, ⇧⌘S, ⌘E) go to the table used last, so two tables on one
screen don't fight over them. Row keys need focus in the rows. While a menu or dialog is open,
keys belong to it.

## Performance

- Rows are memoized: selecting a row or moving focus re-renders that row only. Cells render from
  `row.original` and their row's state. A cell that reads other table state won't update until
  its row does.
- Pages over 100 rows are virtualized; scrolling re-renders only the table body.
- Measured on a production build in Chrome (Intel HD 630), 50,000 tasks in client mode:
  scrolling a 500-row page at 3,600 px/s holds 60 fps (0–2 of 298 frames over 20 ms). Run the
  same check with Tasks → Demo → Memory · 50,000.
- Server mode (SQLite, 50,000 rows, release build): ~12 ms per page, ~60 ms with filters +
  search + facet counts.

## Tests

`vp test` runs filter operators (`filter-fns.test.ts`), saved-view parsing (`serialize.test.ts`),
CSV/JSON export, the memory fetcher, `useServerRows`, and a component test
(`data-table.test.tsx`, Testing Library + happy-dom) for search → rows and header sorting.
`cargo test` in `src-tauri` covers the SQL builder (operators, injection attempts, facets).
