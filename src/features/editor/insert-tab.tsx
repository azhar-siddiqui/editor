import {
  IconAlignCenter,
  IconAlignLeft,
  IconAlignRight,
  IconBlockquote,
  IconCalendar,
  IconCode,
  IconColumnInsertLeft,
  IconColumnInsertRight,
  IconColumnRemove,
  IconLayoutBottombar,
  IconLayoutNavbar,
  IconLink,
  IconListCheck,
  IconPageBreak,
  IconPhoto,
  IconRowInsertBottom,
  IconRowInsertTop,
  IconRowRemove,
  IconSeparatorHorizontal,
  IconTable,
  IconTableOff,
  type Icon,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { format } from "date-fns";
import { useId, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import type { MarginAlign } from "./document-presets";
import { PageNumberMenu } from "./page-number-menu";
import {
  LargeButton,
  MENU_TRIGGER_CLASS,
  MenuTriggerFace,
  RibbonGroup,
  RibbonRow,
  ToolbarButton,
} from "./ribbon-controls";
import { TableSizePicker, type TableSize } from "./table-size-picker";
import { useDocumentSettings } from "./use-document-settings";
import type { EditorSnapshot } from "./use-editor-snapshot";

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

      <RibbonGroup label="Header & footer">
        <RibbonRow>
          <MarginTextPopover band="header" />
          <MarginTextPopover band="footer" />
          <PageNumberMenu editor={editor} />
        </RibbonRow>
      </RibbonGroup>

      <RibbonGroup label="Blocks">
        <RibbonRow>
          <LargeButton
            label="Page break"
            icon={IconPageBreak}
            tooltip="Start the next text on a new page"
            shortcut={["Enter"]}
            onClick={() => chain().setPageBreak().run()}
          />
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
  contentClassName?: string;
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
  contentClassName = "w-72",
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
            className={MENU_TRIGGER_CLASS}
          />
        }
      >
        <MenuTriggerFace icon={icon} label={label} />
      </PopoverTrigger>
      <PopoverContent align="start" className={contentClassName}>
        {children}
      </PopoverContent>
    </Popover>
  );
}

function TablePopover({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState<TableSize>({ cols: 3, rows: 3 });

  const insert = ({ cols, rows }: TableSize) => {
    editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
    setOpen(false);
  };

  return (
    <InsertPopover
      label="Table"
      tooltip="Insert a table"
      icon={<IconTable />}
      open={open}
      onOpenChange={setOpen}
      contentClassName="w-auto"
    >
      <TableSizePicker size={size} onSizeChange={setSize} onInsert={insert} />
    </InsertPopover>
  );
}

/**
 * Adds https:// to an address typed without a scheme ("example.com"), and mailto: to a bare
 * email address. Addresses with a scheme, and in-page or relative links, are kept as typed.
 */
function withScheme(address: string) {
  if (/^[a-z][a-z\d+.-]*:/i.test(address) || /^[/#]/.test(address)) return address;
  if (/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(address)) return `mailto:${address}`;
  return `https://${address}`;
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
          if (url.trim()) insert(withScheme(url.trim()));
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
            type="text"
            inputMode="url"
            autoComplete="url"
            placeholder="example.com"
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
    const typed = url.trim();
    const href = withScheme(typed);
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!typed) chain.unsetLink().run();
    else if (editor.state.selection.empty && !snapshot.link)
      chain
        .insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href } }] })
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
            type="text"
            inputMode="url"
            autoComplete="url"
            placeholder="example.com"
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

const MARGIN_ALIGN_OPTIONS: { value: MarginAlign; label: string; icon: Icon }[] = [
  { value: "left", label: "Align left", icon: IconAlignLeft },
  { value: "center", label: "Align center", icon: IconAlignCenter },
  { value: "right", label: "Align right", icon: IconAlignRight },
];

/** Header or Footer: a line of text repeated in the top or bottom margin of every page. */
function MarginTextPopover({ band }: { band: "header" | "footer" }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const isHeader = band === "header";
  const name = isHeader ? "Header" : "Footer";
  const text = useDocumentSettings((s) => (isHeader ? s.headerText : s.footerText));
  const align = useDocumentSettings((s) => (isHeader ? s.headerAlign : s.footerAlign));
  const set = useDocumentSettings((s) => s.set);

  const setText = (value: string) => set(isHeader ? { headerText: value } : { footerText: value });

  return (
    <InsertPopover
      label={name}
      tooltip={`Edit the text at the ${isHeader ? "top" : "bottom"} of every page`}
      icon={isHeader ? <IconLayoutNavbar /> : <IconLayoutBottombar />}
      pressed={text.trim().length > 0}
      open={open}
      onOpenChange={setOpen}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        className="flex flex-col gap-4"
      >
        <Field>
          <FieldLabel htmlFor={`${id}-text`}>{name} text</FieldLabel>
          <Input
            id={`${id}-text`}
            placeholder={isHeader ? "Document title" : "Company name"}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel id={`${id}-align`}>Alignment</FieldLabel>
          <ToggleGroup
            aria-labelledby={`${id}-align`}
            variant="outline"
            size="sm"
            spacing={0}
            value={[align]}
            onValueChange={(values: string[]) => {
              const next = values[0] as MarginAlign | undefined;
              if (next) set(isHeader ? { headerAlign: next } : { footerAlign: next });
            }}
          >
            {MARGIN_ALIGN_OPTIONS.map(({ value, label, icon: AlignIcon }) => (
              <ToggleGroupItem key={value} value={value} aria-label={label} className="flex-1">
                <AlignIcon />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
        <div className="flex justify-end gap-2">
          {text && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setText("");
                setOpen(false);
              }}
            >
              Remove {name.toLowerCase()}
            </Button>
          )}
          <Button type="submit">Done</Button>
        </div>
      </form>
    </InsertPopover>
  );
}
