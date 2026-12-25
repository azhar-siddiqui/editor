import {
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
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { format } from "date-fns";
import { useId, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { useTooltipTitle } from "@/hooks/use-user-settings";

import { hasBandText, removeBandText, type Band } from "./header-footer";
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
import { useDocumentSettings, useHeaderFooter } from "./use-document-settings";
import { useHeaderFooterEditing } from "./use-header-footer-editing";
import type { EditorSnapshot } from "./use-editor-snapshot";

export function InsertTab({
  editor,
  snapshot,
  currentPage,
}: {
  editor: Editor;
  snapshot: EditorSnapshot;
  /** The page the cursor is on, from 1. */
  currentPage: number;
}) {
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
          <BandMenu band="header" currentPage={currentPage} />
          <BandMenu band="footer" currentPage={currentPage} />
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
  const tooltipTitle = useTooltipTitle();
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            title={tooltipTitle(tooltip)}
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

/** Header or Footer: edit it on the page the cursor is on, or remove it from every page. */
function BandMenu({ band, currentPage }: { band: Band; currentPage: number }) {
  const tooltipTitle = useTooltipTitle();
  const settings = useHeaderFooter();
  const set = useDocumentSettings((s) => s.set);
  const start = useHeaderFooterEditing((s) => s.start);
  const isHeader = band === "header";
  const used = hasBandText(settings, band);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            title={tooltipTitle(`Edit the text at the ${isHeader ? "top" : "bottom"} of the pages`)}
            aria-pressed={used}
            className={MENU_TRIGGER_CLASS}
          />
        }
      >
        <MenuTriggerFace
          icon={isHeader ? <IconLayoutNavbar /> : <IconLayoutBottombar />}
          label={isHeader ? "Header" : "Footer"}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-56"
        // Editing takes the focus to the page; don't pull it back to this button.
        finalFocus={() => useHeaderFooterEditing.getState().editing === null}
      >
        <DropdownMenuItem onClick={() => start(band, currentPage)}>
          <span className="flex flex-col">
            Edit {band}
            <span className="text-xs text-muted-foreground">On the page at the cursor</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!used} onClick={() => set(removeBandText(settings, band))}>
          Remove {band}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
