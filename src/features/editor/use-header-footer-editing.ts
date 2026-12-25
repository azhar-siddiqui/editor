import type { Editor } from "@tiptap/core";
import { create } from "zustand";

import type { Band } from "./header-footer";
import { useDocumentSettings, type RibbonTab } from "./use-document-settings";

interface HeaderFooterEditing {
  /** The header or footer being edited on the page, and the page (from 1); null for none. */
  editing: { band: Band; page: number } | null;
  /** The small editor on the page, while it is open. */
  bandEditor: Editor | null;
  /** Show the document's text, faded, while editing. */
  showDocumentText: boolean;
  /** The ribbon tab to go back to on close. */
  returnTab: RibbonTab;
  start: (band: Band, page: number) => void;
  close: () => void;
  setBandEditor: (editor: Editor | null) => void;
  setShowDocumentText: (show: boolean) => void;
}

/** Header and footer editing on the page. Not saved: a reload starts in the document. */
export const useHeaderFooterEditing = create<HeaderFooterEditing>()((set, get) => ({
  editing: null,
  bandEditor: null,
  showDocumentText: true,
  returnTab: "home",
  start: (band, page) => {
    const settings = useDocumentSettings.getState();
    if (!get().editing) {
      const tab = settings.ribbonTab;
      set({ returnTab: tab === "header-footer" ? "home" : tab });
    }
    settings.set({ ribbonTab: "header-footer" });
    set({ editing: { band, page } });
  },
  close: () => {
    if (!get().editing) return;
    const settings = useDocumentSettings.getState();
    if (settings.ribbonTab === "header-footer") settings.set({ ribbonTab: get().returnTab });
    set({ editing: null });
  },
  setBandEditor: (bandEditor) => set({ bandEditor }),
  setShowDocumentText: (showDocumentText) => set({ showDocumentText }),
}));
