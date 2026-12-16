import type { Table } from "@tanstack/react-table";
import {
  IconCheck,
  IconDeviceFloppy,
  IconDots,
  IconLayoutList,
  IconPencil,
  IconPlus,
  IconStar,
  IconStarFilled,
  IconTrash,
} from "@tabler/icons-react";
import { cn } from "cn";
import { useState, type FormEvent } from "react";

import { DataTableConfirmDialog } from "@/components/data-table/data-table-confirm-dialog";
import { ShortcutTooltip, ToolbarLabel } from "@/components/data-table/data-table-shortcut";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { SavedView } from "@/lib/data-table/serialize";
import { useTableViews } from "@/lib/data-table/store";
import {
  deleteView,
  getDefaultViewState,
  getViewState,
  isSameViewState,
  renameView,
  saveNewView,
  selectView,
  setDefaultView,
  updateView,
} from "@/lib/data-table/views";

const MAX_NAME_LENGTH = 40;

/** One-line name form, used to save a new view and to rename one. */
function ViewNameForm({
  initialName = "",
  submitLabel,
  existingNames,
  onSubmit,
  onCancel,
}: {
  initialName?: string;
  submitLabel: string;
  existingNames: string[];
  onSubmit: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const taken =
    trimmed.toLowerCase() !== initialName.toLowerCase() &&
    existingNames.some((existing) => existing.toLowerCase() === trimmed.toLowerCase());
  const error = taken ? "A view with this name already exists." : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (trimmed && !taken) onSubmit(trimmed);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Input
          // The form opens on an explicit "Save view" / "Rename" click, so focus belongs here.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              onCancel();
            }
          }}
          placeholder="View name"
          aria-label="View name"
          aria-invalid={error ? true : undefined}
          className="h-8"
        />
        <Button type="submit" size="sm" disabled={!trimmed || taken}>
          {submitLabel}
        </Button>
      </div>
      {error && <p className="px-1 text-xs text-destructive">{error}</p>}
    </form>
  );
}

interface DataTableViewsMenuProps<TData> {
  table: Table<TData>;
}

/**
 * Saved views: named sets of filters, search, sorting, columns and density. Pick one to apply
 * it, save the current state as a new view, update, rename, delete, or set the view the table
 * opens with. Views are stored with the table's preferences (per table id).
 */
export function DataTableViewsMenu<TData>({ table }: DataTableViewsMenuProps<TData>) {
  const id = table.options.meta?.dataTableId;
  const { views, defaultViewId, activeViewId } = useTableViews(id);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<
    { kind: "idle" } | { kind: "new" } | { kind: "rename"; view: SavedView }
  >({ kind: "idle" });
  const [pendingDelete, setPendingDelete] = useState<SavedView | null>(null);

  const active = views.find((view) => view.id === activeViewId);
  const current = getViewState(table);
  const modified = !isSameViewState(current, active ? active.state : getDefaultViewState(table));
  const names = views.map((view) => view.name);

  const choose = (view: SavedView | null) => {
    selectView(table, view);
    setOpen(false);
  };

  const renderRow = (view: SavedView | null) => {
    const isActive = (view?.id ?? undefined) === active?.id;
    const isDefault = view ? view.id === defaultViewId : defaultViewId === undefined;
    if (view && mode.kind === "rename" && mode.view.id === view.id) {
      return (
        <li key={view.id} className="px-1 py-1">
          <ViewNameForm
            initialName={view.name}
            submitLabel="Rename"
            existingNames={names}
            onSubmit={(name) => {
              renameView(table, view.id, name);
              setMode({ kind: "idle" });
            }}
            onCancel={() => setMode({ kind: "idle" })}
          />
        </li>
      );
    }
    return (
      <li key={view?.id ?? "all"} className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="min-w-0 flex-1 justify-start font-normal"
          aria-current={isActive ? "true" : undefined}
          onClick={() => choose(view)}
        >
          <IconCheck className={cn(!isActive && "invisible")} aria-hidden />
          <span className="truncate">{view?.name ?? "All rows"}</span>
          {isDefault && (
            <IconStarFilled
              className="ms-auto size-3.5 text-muted-foreground"
              aria-label="Default"
            />
          )}
        </Button>
        {view ? (
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger
                render={
                  <DropdownMenuTrigger
                    render={
                      <Button variant="ghost" size="icon-sm" aria-label={`${view.name} options`} />
                    }
                  />
                }
              >
                <IconDots />
              </TooltipTrigger>
              <TooltipContent>View options</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem
                onClick={() => {
                  updateView(table, view.id);
                  toast.add({ title: `Saved changes to "${view.name}"`, type: "success" });
                }}
              >
                <IconDeviceFloppy />
                Update with current
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setMode({ kind: "rename", view })}>
                <IconPencil />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setDefaultView(table, isDefault ? undefined : view.id)}
              >
                {isDefault ? <IconStar /> : <IconStarFilled />}
                {isDefault ? "Stop opening by default" : "Open by default"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  setOpen(false);
                  setPendingDelete(view);
                }}
              >
                <IconTrash />
                Delete…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          // Keeps "All rows" aligned with the rows that have a menu button.
          <span className="size-7 shrink-0" />
        )}
      </li>
    );
  };

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setMode({ kind: "idle" });
        }}
      >
        <ShortcutTooltip label={active ? `View: ${active.name}` : "Saved views"}>
          <PopoverTrigger render={<Button variant="outline" size="sm" className="max-w-48" />}>
            <IconLayoutList data-icon="inline-start" />
            <ToolbarLabel>{active?.name ?? "Views"}</ToolbarLabel>
            {active && modified && (
              <span className="text-muted-foreground" aria-label="(modified)">
                •
              </span>
            )}
          </PopoverTrigger>
        </ShortcutTooltip>
        <PopoverContent aria-label="Saved views" align="end" className="w-72 gap-2 p-2">
          <p className="px-1 text-xs font-medium text-muted-foreground">Saved views</p>
          <ul className="flex flex-col">
            {renderRow(null)}
            {views.map((view) => renderRow(view))}
          </ul>
          <div className="flex flex-col gap-2 border-t pt-2">
            {mode.kind === "new" ? (
              <ViewNameForm
                submitLabel="Save"
                existingNames={names}
                onSubmit={(name) => {
                  saveNewView(table, name);
                  setMode({ kind: "idle" });
                  toast.add({ title: `Saved view "${name}"`, type: "success" });
                }}
                onCancel={() => setMode({ kind: "idle" })}
              />
            ) : (
              <>
                {active && modified && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="justify-start"
                    onClick={() => {
                      updateView(table, active.id);
                      toast.add({ title: `Saved changes to "${active.name}"`, type: "success" });
                    }}
                  >
                    <IconDeviceFloppy data-icon="inline-start" />
                    <span className="truncate">Save changes to "{active.name}"</span>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="justify-start"
                  onClick={() => setMode({ kind: "new" })}
                >
                  <IconPlus data-icon="inline-start" />
                  Save current as new view
                </Button>
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
      <DataTableConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(next) => !next && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name ?? ""}"?`}
        description="The saved view is removed. Your rows aren't affected."
        confirmLabel="Delete view"
        onConfirm={() => {
          if (pendingDelete) deleteView(table, pendingDelete.id);
        }}
      />
    </>
  );
}
