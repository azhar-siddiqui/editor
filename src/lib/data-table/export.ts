import type { Column, Table } from "@tanstack/react-table";
import { format as formatDate } from "date-fns";

import { saveTextFile } from "@/lib/tauri/files";
import { getColumnLabel, toText } from "./values";

export type ExportFormat = "csv" | "json";
export type ExportValue = string | number | boolean | null;

export interface ExportOptions<TData> {
  format: ExportFormat;
  /** Without extension. Defaults to `<table id>-<yyyy-MM-dd>`. */
  fileName?: string;
  /** Only the selected rows (that pass the current filters). */
  onlySelected?: boolean;
  /** Skip hidden columns. Defaults to true. */
  onlyVisibleColumns?: boolean;
  /**
   * Rows to export instead of the table's own, e.g. every matching row fetched from the server
   * (the table only holds the current page in server mode).
   */
  rows?: TData[];
}

/** Columns that end up in an export: those with values, minus `meta.exportable: false`. */
export function getExportColumns<TData>(table: Table<TData>, onlyVisible = true) {
  const columns = onlyVisible ? table.getVisibleLeafColumns() : table.getAllLeafColumns();
  return columns.filter(
    (column) =>
      column.columnDef.meta?.exportable !== false &&
      (column.accessorFn !== undefined || column.columnDef.meta?.exportValue !== undefined),
  );
}

function exportValue<TData>(column: Column<TData>, row: TData, index: number): ExportValue {
  const value = column.accessorFn?.(row, index);
  const custom = column.columnDef.meta?.exportValue;
  if (custom) return custom(row, value);
  if (value === null || value === undefined) return null;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return formatDate(value, "yyyy-MM-dd HH:mm:ss");
  // Option columns export what people see ("In progress"), not the stored id.
  const options = column.columnDef.meta?.options;
  if (options) {
    const labelOf = (item: unknown) =>
      options.find((option) => option.value === toText(item))?.label ?? toText(item);
    return Array.isArray(value) ? value.map(labelOf).join(", ") : labelOf(value);
  }
  return toText(value);
}

/** The rows an export covers: all matching rows in the current sort order, or the selected ones. */
export function getExportRows<TData>(table: Table<TData>, onlySelected = false): TData[] {
  const rows = table.getPrePaginationRowModel().rows;
  return (onlySelected ? rows.filter((row) => row.getIsSelected()) : rows).map((r) => r.original);
}

export interface ExportSheet {
  /** Column ids, used as JSON keys. */
  keys: string[];
  /** Column labels, used as CSV headers. */
  headers: string[];
  records: ExportValue[][];
}

export function buildExportSheet<TData>(columns: Column<TData>[], rows: TData[]): ExportSheet {
  return {
    keys: columns.map((column) => column.id),
    headers: columns.map((column) => getColumnLabel(column)),
    records: rows.map((row, index) => columns.map((column) => exportValue(column, row, index))),
  };
}

// Spreadsheet apps run text that starts with these as a formula ("CSV injection").
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value: ExportValue) {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * RFC 4180 CSV with CRLF line ends and a UTF-8 byte order mark, so Excel reads non-Latin text
 * and currency symbols correctly. Text that looks like a formula is prefixed with `'`.
 */
export function toCsv({ headers, records }: ExportSheet) {
  const lines = [headers, ...records].map((cells) => cells.map(csvCell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** An array of objects keyed by column id. */
export function toJson({ keys, records }: ExportSheet) {
  const objects = records.map((record) =>
    Object.fromEntries(keys.map((key, index) => [key, record[index] ?? null])),
  );
  return `${JSON.stringify(objects, null, 2)}\n`;
}

const FILE_TYPES: Record<ExportFormat, { name: string; extensions: string[] }> = {
  csv: { name: "CSV", extensions: ["csv"] },
  json: { name: "JSON", extensions: ["json"] },
};

/**
 * Exports the table through the native save dialog. Uses `meta.label` for headers and
 * `meta.exportValue` when set; skips `exportable: false` columns. Returns the saved path, or
 * `null` when the user cancels.
 */
export async function exportTableToFile<TData>(table: Table<TData>, options: ExportOptions<TData>) {
  const { format, onlySelected = false, onlyVisibleColumns = true } = options;
  const columns = getExportColumns(table, onlyVisibleColumns);
  const rows = options.rows ?? getExportRows(table, onlySelected);
  const sheet = buildExportSheet(columns, rows);
  const baseName =
    options.fileName ??
    `${table.options.meta?.dataTableId ?? "export"}-${formatDate(new Date(), "yyyy-MM-dd")}`;

  return saveTextFile({
    fileName: `${baseName}.${format}`,
    contents: format === "csv" ? toCsv(sheet) : toJson(sheet),
    filter: FILE_TYPES[format],
  });
}
