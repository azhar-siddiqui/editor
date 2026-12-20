import { IconChevronDown, IconFileDescription, IconFocus2, IconTrash } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { formatDistance } from "date-fns";
import { Fragment, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldLabel } from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { formatNumber } from "@/lib/format";

import { DOCUMENT_THEMES, PAGE_MARGINS, PARAGRAPH_STYLES, type StyleId } from "./document-presets";
import { FontFamilySelect, FontSizeInput, LineHeightSelect } from "./text-controls";
import { pageSizeDetail } from "./page-size-menu";
import { resolvePageSize, useDocumentSettings } from "./use-document-settings";
import type { EditorSnapshot } from "./use-editor-snapshot";

const STYLE_ITEMS = PARAGRAPH_STYLES.map((style) => ({ label: style.label, value: style.id }));

function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Collapsible defaultOpen className="flex flex-col gap-3">
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="group -mx-2 justify-between px-2 font-semibold aria-expanded:bg-transparent hover:aria-expanded:bg-muted"
          />
        }
      >
        {title}
        <IconChevronDown className="transition-transform group-data-panel-open:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function PropertiesPanel({
  editor,
  snapshot,
  savedAt,
}: {
  editor: Editor;
  snapshot: EditorSnapshot;
  savedAt: Date | null;
}) {
  return (
    <Tabs defaultValue="selection" className="flex h-full min-h-0 flex-col gap-0">
      <div className="p-3 pb-2">
        <TabsList className="w-full">
          <TabsTrigger value="selection">
            <IconFocus2 />
            Selection
          </TabsTrigger>
          <TabsTrigger value="document">
            <IconFileDescription />
            Document
          </TabsTrigger>
        </TabsList>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <TabsContent value="selection" className="flex flex-col gap-4 p-4 pt-2">
          <SelectionProperties editor={editor} snapshot={snapshot} />
        </TabsContent>
        <TabsContent value="document" className="flex flex-col gap-4 p-4 pt-2">
          <DocumentProperties editor={editor} snapshot={snapshot} savedAt={savedAt} />
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

function SelectionProperties({ editor, snapshot }: { editor: Editor; snapshot: EditorSnapshot }) {
  return (
    <>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>Document</BreadcrumbItem>
          {snapshot.path.map(({ key, label }) => (
            <Fragment key={key}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {key === "block" ? <BreadcrumbPage>{label}</BreadcrumbPage> : label}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      <PanelSection title="Text">
        <Field>
          <FieldLabel>Style</FieldLabel>
          <Select
            items={STYLE_ITEMS}
            value={snapshot.style}
            onValueChange={(value: StyleId | null) => {
              if (value) editor.chain().focus().setDocumentStyle(value).run();
            }}
          >
            <SelectTrigger aria-label="Style" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STYLE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel>Font</FieldLabel>
          <FontFamilySelect editor={editor} value={snapshot.fontFamily} className="h-8 w-full" />
        </Field>
        <Field>
          <FieldLabel>Size in px</FieldLabel>
          <FontSizeInput editor={editor} value={snapshot.fontSize} className="h-8 w-full" />
        </Field>
        <Field>
          <FieldLabel>Line spacing</FieldLabel>
          <LineHeightSelect editor={editor} value={snapshot.lineSpacing} className="h-8 w-full" />
        </Field>
      </PanelSection>
    </>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate tabular-nums">{value}</span>
    </div>
  );
}

function DocumentProperties({
  editor,
  snapshot,
  savedAt,
}: {
  editor: Editor;
  snapshot: EditorSnapshot;
  savedAt: Date | null;
}) {
  const settings = useDocumentSettings();
  const size = resolvePageSize(settings.pageSize, settings.customPageSize);
  const margins = PAGE_MARGINS.find((m) => m.id === settings.margins);
  const theme = DOCUMENT_THEMES.find((t) => t.id === settings.themeId);

  const clear = () => {
    editor.chain().focus().clearContent(true).run();
    toast.add({ title: "Document cleared", description: "Undo with Ctrl/⌘ Z.", type: "success" });
  };

  return (
    <>
      <PanelSection title="Statistics">
        <Stat label="Words" value={formatNumber(snapshot.words)} />
        <Stat label="Characters" value={formatNumber(snapshot.characters)} />
        <Stat
          label="Last saved"
          value={savedAt ? <SavedAgo savedAt={savedAt} /> : "On this device"}
        />
      </PanelSection>
      <Separator />
      <PanelSection title="Page setup">
        <Stat label="Size" value={`${size.label} (${pageSizeDetail(size)})`} />
        <Stat
          label="Orientation"
          value={settings.orientation === "portrait" ? "Portrait" : "Landscape"}
        />
        <Stat label="Margins" value={margins?.label ?? "—"} />
        <Stat label="Theme" value={theme?.label ?? "—"} />
      </PanelSection>
      <Separator />
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" className="self-start" />}>
          <IconTrash />
          Clear document
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear the whole document?</AlertDialogTitle>
            <AlertDialogDescription>
              All text, tables and images on the page are removed. You can undo this until you leave
              the editor.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={clear}>
              Clear document
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** "2 minutes ago", kept current while the document sits idle. */
function SavedAgo({ savedAt }: { savedAt: Date }) {
  const now = useNow();
  return formatDistance(savedAt, now, { addSuffix: true });
}
