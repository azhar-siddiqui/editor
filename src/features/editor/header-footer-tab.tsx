import {
  IconAlignCenter,
  IconAlignLeft,
  IconAlignRight,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconColumns2,
  IconEye,
  IconFileDescription,
  IconFiles,
  IconNumbers,
  type Icon,
} from "@tabler/icons-react";

import { ScrollArea } from "@/components/ui/scroll-area";

import { BandDistanceFields } from "./band-distance-fields";
import type { MarginAlign } from "./document-presets";
import {
  bandNeighbors,
  bandText,
  pageVariant,
  type BandMark,
  type MarginField,
} from "./header-footer";
import { LargeButton, RibbonGroup, RibbonRow, ToolbarToggle } from "./ribbon-controls";
import { useDocumentSettings, useHeaderFooter } from "./use-document-settings";
import { useHeaderFooterEditing } from "./use-header-footer-editing";

const ALIGNMENTS: { value: MarginAlign; label: string; icon: Icon; key: string }[] = [
  { value: "left", label: "Align left", icon: IconAlignLeft, key: "L" },
  { value: "center", label: "Align center", icon: IconAlignCenter, key: "E" },
  { value: "right", label: "Align right", icon: IconAlignRight, key: "R" },
];

/** The Header & Footer tab, shown while a header or footer is edited on the page. */
export function HeaderFooterTab({ sections }: { sections: number[] }) {
  const editing = useHeaderFooterEditing((s) => s.editing);
  const bandEditor = useHeaderFooterEditing((s) => s.bandEditor);
  const showDocumentText = useHeaderFooterEditing((s) => s.showDocumentText);
  const { start, close, setShowDocumentText } = useHeaderFooterEditing.getState();
  const settings = useHeaderFooter();
  const set = useDocumentSettings((s) => s.set);

  if (!editing) return null;
  const { band } = editing;
  const page = Math.min(editing.page, sections.length);
  const { previous, next } = bandNeighbors(settings, sections, page);
  const { align } = bandText(settings, band, pageVariant(page));
  const insert = (field: MarginField) => {
    if (!bandEditor) return;
    // The field takes the formatting text typed here would get.
    const { storedMarks, selection } = bandEditor.state;
    const marks = (storedMarks ?? selection.$from.marks()).map((mark) => mark.toJSON() as BandMark);
    bandEditor
      .chain()
      .focus()
      .insertContent({ type: "marginField", attrs: { field }, marks })
      .run();
  };

  return (
    // The groups are wider than a small window, so they scroll sideways.
    <ScrollArea className="min-w-0 flex-1">
      <div className="flex h-full w-max items-stretch gap-3">
        <RibbonGroup label="Navigation">
          <RibbonRow equal>
            <LargeButton
              label="Previous"
              icon={IconChevronLeft}
              tooltip={`Go to the previous ${band}`}
              disabled={previous === null}
              onClick={() => previous !== null && start(band, previous)}
            />
            <LargeButton
              label="Next"
              icon={IconChevronRight}
              tooltip={`Go to the next ${band}`}
              disabled={next === null}
              onClick={() => next !== null && start(band, next)}
            />
          </RibbonRow>
        </RibbonGroup>
        <RibbonGroup label="Insert">
          <RibbonRow equal>
            <LargeButton
              label="Page number"
              icon={IconNumbers}
              tooltip="Insert the page number at the cursor"
              disabled={!bandEditor}
              onClick={() => insert("page")}
            />
            <LargeButton
              label="Page count"
              icon={IconFiles}
              tooltip="Insert the number of pages at the cursor"
              disabled={!bandEditor}
              onClick={() => insert("pages")}
            />
          </RibbonRow>
        </RibbonGroup>
        <RibbonGroup label="Alignment">
          <RibbonRow>
            {ALIGNMENTS.map(({ value, label, icon, key }) => (
              <ToolbarToggle
                key={value}
                label={label}
                icon={icon}
                shortcut={["Shift", key]}
                pressed={align === value}
                onPressedChange={() => bandEditor?.chain().focus().setTextAlign(value).run()}
              />
            ))}
          </RibbonRow>
        </RibbonGroup>
        <RibbonGroup label="Options">
          <RibbonRow equal>
            <LargeButton
              label={"Different\nfirst page"}
              icon={IconFileDescription}
              tooltip="Give the first page its own header and footer"
              pressed={settings.differentFirstPage}
              onClick={() => set({ differentFirstPage: !settings.differentFirstPage })}
            />
            <LargeButton
              label={"Different\nodd & even"}
              icon={IconColumns2}
              tooltip="Give odd and even pages their own headers and footers"
              pressed={settings.differentOddEven}
              onClick={() => set({ differentOddEven: !settings.differentOddEven })}
            />
            <LargeButton
              label={"Document\ntext"}
              icon={IconEye}
              tooltip="Show the document's text while editing"
              pressed={showDocumentText}
              onClick={() => setShowDocumentText(!showDocumentText)}
            />
          </RibbonRow>
        </RibbonGroup>
        <RibbonGroup label="Position">
          <BandDistanceFields inline />
        </RibbonGroup>
        <RibbonGroup label="Close">
          <LargeButton
            label={"Close header\nand footer"}
            icon={IconCheck}
            tooltip="Go back to the document (Esc)"
            onClick={close}
          />
        </RibbonGroup>
      </div>
    </ScrollArea>
  );
}
