/**
 * Row dividers are drawn on the cells, with the separate border model, never on `<tr>`.
 * WebKit (Safari, and the Tauri window on macOS) paints `<tr>` borders under
 * `border-collapse: collapse` in the text color instead of `border-border`, which showed as
 * bright white lines in the dark theme. Cell borders take their own color in every engine, and
 * they move with the sticky header and pinned columns.
 */
export const TABLE_CLASS = "table-fixed border-separate border-spacing-0";

/** Header cells: the line under the header. */
export const HEAD_CELL_CLASS = "border-b border-border";

/** Body cells: the line under each row, except the last. */
export const BODY_CELL_CLASS = "border-b border-border [tr:last-child>&]:border-b-0";

/** Footer cells: the line above the footer. */
export const FOOT_CELL_CLASS = "border-t border-border";
