import { IconFileDescription, IconFocus2 } from "@tabler/icons-react";
import type { Editor } from "@tiptap/core";
import { formatDistance } from "date-fns";
import { Fragment, useState } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
import { useNow } from "@/hooks/use-now";
import { formatNumber } from "@/lib/format";

import { PARAGRAPH_STYLES, type StyleId } from "./document-presets";
import {
  FontFamilySelect,
  FontSizeInput,
  FontStyleSelect,
  LineHeightSelect,
} from "./text-controls";
import { DocumentProperties } from "./document-properties";
import { PanelSection, Stat } from "./panel-section";
import { useHeaderFooterEditing } from "./use-header-footer-editing";
import type { PageOrientation } from "./use-page-orientation";
import { useFormatTarget, type EditorSnapshot } from "./use-editor-snapshot";

const STYLE_ITEMS = PARAGRAPH_STYLES.map((style) => ({ label: style.label, value: style.id }));

export function PropertiesPanel({
  editor,
  snapshot,
  savedAt,
  orientation,
  currentPage,
}: {
  editor: Editor;
  snapshot: EditorSnapshot;
  savedAt: Date | null;
  orientation: PageOrientation;
  currentPage: number;
}) {
  const editingBand = useHeaderFooterEditing((s) => s.editing !== null);
  const [tab, setTab] = useState(editingBand ? "document" : "selection");
  // Editing a header or footer opens the Document tab, which has its options.
  const [wasEditing, setWasEditing] = useState(editingBand);
  if (editingBand !== wasEditing) {
    setWasEditing(editingBand);
    if (editingBand) setTab("document");
  }

  return (
    <Tabs
      value={tab}
      onValueChange={(value: string) => setTab(value)}
      className="flex h-full min-h-0 flex-col gap-0"
    >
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
          <SelectionProperties editor={editor} snapshot={snapshot} savedAt={savedAt} />
        </TabsContent>
        <TabsContent value="document" className="flex flex-col gap-4 p-4 pt-2">
          <DocumentProperties editor={editor} orientation={orientation} currentPage={currentPage} />
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

function SelectionProperties({
  editor: documentEditor,
  snapshot: documentSnapshot,
  savedAt,
}: {
  editor: Editor;
  snapshot: EditorSnapshot;
  savedAt: Date | null;
}) {
  const { editor, snapshot, inBand } = useFormatTarget(documentEditor, documentSnapshot);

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
            disabled={inBand}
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
          <FieldLabel>Font style</FieldLabel>
          <FontStyleSelect editor={editor} snapshot={snapshot} className="h-8 w-full" />
        </Field>
        <Field>
          <FieldLabel>Size in px</FieldLabel>
          <FontSizeInput editor={editor} value={snapshot.fontSize} className="h-8 w-full" />
        </Field>
        <Field>
          <FieldLabel>Line spacing</FieldLabel>
          <LineHeightSelect
            editor={editor}
            value={snapshot.lineSpacing}
            disabled={inBand}
            className="h-8 w-full"
          />
        </Field>
      </PanelSection>
      <Separator />
      <PanelSection title="Document">
        <Stat label="Words" value={formatNumber(snapshot.words)} />
        <Stat label="Characters" value={formatNumber(snapshot.characters)} />
        <Stat
          label="Last saved"
          value={savedAt ? <SavedAgo savedAt={savedAt} /> : "On this device"}
        />
      </PanelSection>
    </>
  );
}

/** "2 minutes ago", kept current while the document sits idle. */
function SavedAgo({ savedAt }: { savedAt: Date }) {
  const now = useNow();
  // `now` only ticks now and then, so a save since the last tick is newer than it: clamp, or it
  // would read "in less than a minute".
  return formatDistance(savedAt, Math.max(now.getTime(), savedAt.getTime()), { addSuffix: true });
}
