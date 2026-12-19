import {
  IconBlockquote,
  IconCalendar,
  IconCode,
  IconColumnInsertLeft,
  IconColumnInsertRight,
  IconColumnRemove,
  IconLink,
  IconListCheck,
  IconPhoto,
  IconRowInsertBottom,
  IconRowInsertTop,
  IconRowRemove,
  IconSeparatorHorizontal,
  IconTable,
  IconTableOff,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { format } from "date-fns";
import { useId, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";

import { LargeButton, RibbonGroup, RibbonRow, ToolbarButton } from "./ribbon-controls";
import type { EditorSnapshot } from "./use-editor-snapshot";

const LARGE_TRIGGER_CLASS =
  "h-auto min-w-16 flex-col gap-1 px-2 py-1.5 text-xs font-normal [&_svg]:size-5";

export function InsertTab({ editor, snapshot }: { editor: Editor; snapshot: EditorSnapshot }) {
  const chain = () => editor.chain().focus();

  return (
    <>
      <RibbonGroup label="Tables">
        <RibbonRow>
          <TablePopover editor={editor} />
          <div className="grid grid-cols-3 gap-0.5">
            <ToolbarButton
              label="Insert row above"
              icon={IconRowInsertTop}
              disabled={!snapshot.inTable}
              onClick={() => chain().addRowBefore().run()}
            />
            <ToolbarButton
              label="Insert row below"
              icon={IconRowInsertBottom}
              disabled={!snapshot.inTable}
              onClick={() => chain().addRowAfter().run()}
            />
            <ToolbarButton
              label="Delete row"
              icon={IconRowRemove}
              disabled={!snapshot.inTable}
              onClick={() => chain().deleteRow().run()}
            />
            <ToolbarButton
              label="Insert column left"
              icon={IconColumnInsertLeft}
              disabled={!snapshot.inTable}
              onClick={() => chain().addColumnBefore().run()}
            />
            <ToolbarButton
              label="Insert column right"
              icon={IconColumnInsertRight}
              disabled={!snapshot.inTable}
              onClick={() => chain().addColumnAfter().run()}
            />
            <ToolbarButton
              label="Delete column"
              icon={IconColumnRemove}
              disabled={!snapshot.inTable}
              onClick={() => chain().deleteColumn().run()}
            />
          </div>
          <LargeButton
            label="Delete table"
            icon={IconTableOff}
            tooltip="Delete the table the cursor is in (undo with Ctrl/⌘ Z)"
            disabled={!snapshot.inTable}
            onClick={() => chain().deleteTable().run()}
          />
        </RibbonRow>
      </RibbonGroup>

      <RibbonGroup label="Media">
        <RibbonRow>
          <ImagePopover editor={editor} />
          <LinkPopover editor={editor} snapshot={snapshot} />
        </RibbonRow>
      </RibbonGroup>

      <RibbonGroup label="Blocks">
        <RibbonRow>
          <LargeButton
            label="Divider"
            icon={IconSeparatorHorizontal}
            tooltip="Insert a horizontal line"
            onClick={() => chain().setHorizontalRule().run()}
          />
          <LargeButton
            label="Quote"
            icon={IconBlockquote}
            tooltip="Turn the paragraph into a block quote"
            pressed={snapshot.blockquote}
            onClick={() => chain().toggleBlockquote().run()}
          />
          <LargeButton
            label="Code"
            icon={IconCode}
            tooltip="Insert a code block"
            pressed={snapshot.codeBlock}
            onClick={() => chain().toggleCodeBlock().run()}
          />
          <LargeButton
            label="Checklist"
            icon={IconListCheck}
            tooltip="Insert a checklist"
            pressed={snapshot.taskList}
            onClick={() => chain().toggleTaskList().run()}
          />
          <LargeButton
            label="Date"
            icon={IconCalendar}
            tooltip="Insert today's date"
            onClick={() => chain().insertContent(format(new Date(), "PPP")).run()}
          />
        </RibbonRow>
      </RibbonGroup>
    </>
  );
}

interface InsertPopoverProps {
  label: string;
  tooltip: string;
  icon: ReactNode;
  pressed?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

/** A tall ribbon button that opens a small form. */
function InsertPopover({
  label,
  tooltip,
  icon,
  pressed,
  open,
  onOpenChange,
  children,
}: InsertPopoverProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            title={tooltip}
            aria-pressed={pressed}
            className={`${LARGE_TRIGGER_CLASS} aria-pressed:bg-muted`}
          />
        }
      >
        {icon}
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        {children}
      </PopoverContent>
    </Popover>
  );
}

function TablePopover({ editor }: { editor: Editor }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState("3");
  const [cols, setCols] = useState("3");

  const clamp = (value: string) => Math.min(20, Math.max(1, Number.parseInt(value, 10) || 1));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    editor
      .chain()
      .focus()
      .insertTable({ rows: clamp(rows), cols: clamp(cols), withHeaderRow: true })
      .run();
    setOpen(false);
  };

  return (
    <InsertPopover
      label="Table"
      tooltip="Insert a table"
      icon={<IconTable />}
      open={open}
      onOpenChange={setOpen}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <FieldGroup className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor={`${id}-rows`}>Rows</FieldLabel>
            <Input
              id={`${id}-rows`}
              type="number"
              min={1}
              max={20}
              value={rows}
              onChange={(event) => setRows(event.target.value)}
              className="tabular-nums"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-cols`}>Columns</FieldLabel>
            <Input
              id={`${id}-cols`}
              type="number"
              min={1}
              max={20}
              value={cols}
              onChange={(event) => setCols(event.target.value)}
              className="tabular-nums"
            />
          </Field>
        </FieldGroup>
        <Button type="submit" className="self-end">
          Insert table
        </Button>
      </form>
    </InsertPopover>
  );
}

function ImagePopover({ editor }: { editor: Editor }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");

  const insert = (src: string) => {
    editor.chain().focus().setImage({ src }).run();
    setOpen(false);
    setUrl("");
  };

  const upload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") insert(reader.result);
    });
    reader.addEventListener("error", () => {
      toast.add({ title: "Couldn't read the image", type: "error" });
    });
    reader.readAsDataURL(file);
  };

  return (
    <InsertPopover
      label="Image"
      tooltip="Insert an image"
      icon={<IconPhoto />}
      open={open}
      onOpenChange={setOpen}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (url.trim()) insert(url.trim());
        }}
        className="flex flex-col gap-4"
      >
        <Field>
          <FieldLabel htmlFor={`${id}-file`}>From this device</FieldLabel>
          <Input
            id={`${id}-file`}
            type="file"
            accept="image/*"
            onChange={(event) => upload(event.target.files?.[0])}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-url`}>Or from a link</FieldLabel>
          <Input
            id={`${id}-url`}
            type="url"
            placeholder="https://…"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
        </Field>
        <Button type="submit" disabled={!url.trim()} className="self-end">
          Insert image
        </Button>
      </form>
    </InsertPopover>
  );
}

function LinkPopover({ editor, snapshot }: { editor: Editor; snapshot: EditorSnapshot }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");

  const onOpenChange = (next: boolean) => {
    if (next) setUrl(snapshot.linkHref);
    setOpen(next);
  };

  const apply = (event: FormEvent) => {
    event.preventDefault();
    const href = url.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!href) chain.unsetLink().run();
    else if (editor.state.selection.empty && !snapshot.link)
      chain
        .insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] })
        .run();
    else chain.setLink({ href }).run();
    setOpen(false);
  };

  return (
    <InsertPopover
      label="Link"
      tooltip="Add or edit a link"
      icon={<IconLink />}
      pressed={snapshot.link}
      open={open}
      onOpenChange={onOpenChange}
    >
      <form onSubmit={apply} className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor={`${id}-href`}>Link address</FieldLabel>
          <Input
            id={`${id}-href`}
            type="url"
            placeholder="https://…"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2">
          {snapshot.link && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setOpen(false);
              }}
            >
              Remove link
            </Button>
          )}
          <Button type="submit">{snapshot.link ? "Update link" : "Add link"}</Button>
        </div>
      </form>
    </InsertPopover>
  );
}
