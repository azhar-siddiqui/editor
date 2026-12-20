import { IconColumnInsertRight, IconRowInsertBottom } from "@tabler/icons-react";
import { useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

const GRID = 8;
const MAX_SIZE = 20;

export interface TableSize {
  cols: number;
  rows: number;
}

const clamp = (value: number) => Math.min(MAX_SIZE, Math.max(1, value));

/**
 * Word-style table size picker: hover or arrow through the grid to pick a size, click or press
 * Enter to insert. The inputs below allow sizes larger than the grid.
 */
export function TableSizePicker({
  size,
  onSizeChange,
  onInsert,
}: {
  size: TableSize;
  onSizeChange: (size: TableSize) => void;
  onInsert: (size: TableSize) => void;
}) {
  const grid = useRef<HTMLFieldSetElement>(null);

  const focusCell = (next: TableSize) => {
    onSizeChange(next);
    grid.current?.querySelector<HTMLElement>(`[data-cell="${next.cols}-${next.rows}"]`)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { cols, rows } = size;
    const moves: Record<string, TableSize> = {
      ArrowRight: { cols: Math.min(GRID, cols + 1), rows },
      ArrowLeft: { cols: Math.max(1, cols - 1), rows },
      ArrowDown: { cols, rows: Math.min(GRID, rows + 1) },
      ArrowUp: { cols, rows: Math.max(1, rows - 1) },
    };
    const next = moves[event.key];
    if (!next) return;
    event.preventDefault();
    focusCell(next);
  };

  // Keep one cell in the tab order: the picked one, or the corner when the size is off-grid.
  const focusCol = Math.min(GRID, size.cols);
  const focusRow = Math.min(GRID, size.rows);

  return (
    <div className="flex flex-col gap-3">
      <fieldset ref={grid} aria-label="Table size" className="flex flex-col gap-1">
        {Array.from({ length: GRID }, (_, r) => (
          <div key={r} className="flex gap-1">
            {Array.from({ length: GRID }, (_, c) => {
              const cell = { cols: c + 1, rows: r + 1 };
              const on = cell.cols <= size.cols && cell.rows <= size.rows;
              return (
                <Button
                  key={c}
                  variant="ghost"
                  data-cell={`${cell.cols}-${cell.rows}`}
                  data-on={on}
                  aria-label={`${cell.cols} by ${cell.rows} table`}
                  tabIndex={cell.cols === focusCol && cell.rows === focusRow ? 0 : -1}
                  onMouseEnter={() => onSizeChange(cell)}
                  onFocus={() => onSizeChange(cell)}
                  onKeyDown={onKeyDown}
                  onClick={() => onInsert(cell)}
                  className="size-7 rounded-md border-border bg-card p-0 transition-none hover:bg-primary/10 data-[on=true]:border-primary data-[on=true]:bg-primary/10"
                />
              );
            })}
          </div>
        ))}
      </fieldset>

      <div className="flex items-center gap-2">
        <SizeInput
          label="Columns"
          icon={<IconColumnInsertRight />}
          value={size.cols}
          onChange={(cols) => onSizeChange({ ...size, cols })}
        />
        <span aria-hidden className="text-sm text-muted-foreground">
          ×
        </span>
        <SizeInput
          label="Rows"
          icon={<IconRowInsertBottom />}
          value={size.rows}
          onChange={(rows) => onSizeChange({ ...size, rows })}
        />
      </div>
      <Button onClick={() => onInsert(size)}>Insert table</Button>
    </div>
  );
}

function SizeInput({
  label,
  icon,
  value,
  onChange,
}: {
  label: string;
  icon: React.ReactNode;
  value: number;
  onChange: (value: number) => void;
}) {
  // What's typed, while it's being edited: lets the field be cleared to type a new number.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <InputGroup className="min-w-0 flex-1">
      <InputGroupAddon>{icon}</InputGroupAddon>
      <InputGroupInput
        aria-label={label}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_SIZE}
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          const next = Number.parseInt(event.target.value, 10);
          if (!Number.isNaN(next)) onChange(clamp(next));
        }}
        onBlur={() => setDraft(null)}
        className="tabular-nums"
      />
    </InputGroup>
  );
}
