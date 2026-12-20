import type { Content, Editor } from "@tiptap/core";
import { useEditor } from "@tiptap/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { createExtensions } from "./extensions";
import { INITIAL_CONTENT } from "./initial-content";

const STORAGE_KEY = "editor-document";
const SAVE_DELAY_MS = 600;

export type SaveStatus = "saved" | "saving" | "error";

function loadDocument(): Content {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as Content) : INITIAL_CONTENT;
  } catch {
    return INITIAL_CONTENT;
  }
}

/** The Tiptap editor for the document, autosaved to localStorage while the user types. */
export function useDocumentEditor() {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const extensions = useMemo(() => createExtensions(), []);

  const editor = useEditor({
    extensions,
    content: loadDocument(),
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { class: "doc-content", spellcheck: "true", "aria-label": "Document" },
    },
    onUpdate: ({ editor: current }) => {
      setStatus("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => save(current), SAVE_DELAY_MS);
    },
  });

  function save(current: Editor | null = editor) {
    timer.current = undefined;
    if (!current || current.isDestroyed) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current.getJSON()));
      setStatus("saved");
      setSavedAt(new Date());
    } catch {
      setStatus("error");
    }
  }

  // Write a pending save right away when the page unmounts or the window reloads or closes,
  // instead of dropping edits made in the last SAVE_DELAY_MS.
  const flushRef = useRef<() => void>(() => {});
  useEffect(() => {
    flushRef.current = () => {
      if (timer.current === undefined) return;
      clearTimeout(timer.current);
      save();
    };
  });
  useEffect(() => {
    const flush = () => flushRef.current();
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  return { editor, status, savedAt, retrySave: () => save() };
}
