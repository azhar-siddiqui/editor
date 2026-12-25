import { EditorContent, useEditor } from "@tiptap/react";
import { cn } from "cn";
import { useEffect, useRef } from "react";

import { MARGIN_ALIGNMENTS } from "./document-presets";
import {
  bandText,
  bandTextPatch,
  marginText,
  numberAfterText,
  pageNumberLine,
  pageVariant,
  type Band,
  type HeaderFooterSettings,
} from "./header-footer";
import { BAND_EXTENSIONS, bandContent, bandContentText } from "./margin-band-schema";
import { MarginTokens } from "./margin-tokens";
import { bandBoxStyle, bandClasses, type BandBox } from "./page-margin-band";
import { useDocumentSettings } from "./use-document-settings";
import { useHeaderFooterEditing } from "./use-header-footer-editing";

/**
 * A header or footer edited in place on its page. Give it a `key` from the page, band and kind
 * of page: it reads the text once, and from then on writes what is typed to the settings.
 */
export function MarginBandEditor({
  band,
  page,
  pages,
  settings,
  box,
}: {
  band: Band;
  page: number;
  pages: number;
  settings: HeaderFooterSettings;
  box: BandBox;
}) {
  const root = useRef<HTMLDivElement>(null);
  const setBandEditor = useHeaderFooterEditing((s) => s.setBandEditor);
  const line = bandText(settings, band, pageVariant(page));
  const { text, align } = line;
  const numbers = pageNumberLine(settings, band, pageVariant(page));
  const show = (tokens: Parameters<typeof marginText>[0]) =>
    marginText(tokens, page, pages, settings);

  const classes = bandClasses(band, align === "center" || numbers.center.length > 0);

  // Page fields read their values from these (editor.css).
  const fieldValues: Record<string, string> = {
    "--margin-page": JSON.stringify(show([{ field: "page" }])),
    "--margin-pages": JSON.stringify(show([{ field: "pages" }])),
  };

  const editor = useEditor({
    extensions: BAND_EXTENSIONS,
    content: bandContent(line),
    autofocus: "end",
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        class: "outline-none",
        role: "textbox",
        "aria-label": band === "header" ? "Header text" : "Footer text",
      },
      // The line can't wrap, so pasted line breaks become spaces.
      transformPastedText: (pasted) => pasted.replace(/\s*[\r\n]+\s*/g, " "),
      handleKeyDown: (_view, event) => {
        if (event.key === "Escape") {
          useHeaderFooterEditing.getState().close();
          return true;
        }
        if (event.key === "Enter" && !event.metaKey && !event.ctrlKey) return true;
        return false;
      },
    },
    onUpdate: ({ editor: current }) => {
      const stored = useDocumentSettings.getState();
      const next = bandContentText(current.state.doc);
      stored.set(bandTextPatch(stored, band, pageVariant(page), next));
    },
  });

  useEffect(() => {
    setBandEditor(editor);
    return () => setBandEditor(null);
  }, [editor, setBandEditor]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
    // A click anywhere in the band puts the cursor in its text.
    const onMouseDown = (event: MouseEvent) => {
      if (editor.view.dom.contains(event.target as globalThis.Node)) return;
      event.preventDefault();
      editor.commands.focus("end");
    };
    element.addEventListener("mousedown", onMouseDown);
    return () => element.removeEventListener("mousedown", onMouseDown);
  }, [editor]);

  return (
    <div
      ref={root}
      className={cn(classes.band, "cursor-text")}
      style={{ ...bandBoxStyle(band, box, settings), ...fieldValues }}
    >
      <div className={cn("flex max-w-full min-w-0 overflow-hidden", classes.slot[align])}>
        <EditorContent editor={editor} className="doc-margin-editor min-w-0" />
        {text === "" && (
          <span aria-hidden className="shrink-0 opacity-60">
            Type {band} text
          </span>
        )}
        {numbers[align].length > 0 && (
          <span className="shrink-0 whitespace-pre">
            <MarginTokens tokens={numberAfterText(line, numbers[align])} show={show} />
          </span>
        )}
      </div>
      {MARGIN_ALIGNMENTS.filter((slot) => slot !== align && numbers[slot].length > 0).map(
        (slot) => (
          <span key={slot} className={cn("max-w-full min-w-0 truncate", classes.slot[slot])}>
            {show(numbers[slot])}
          </span>
        ),
      )}
    </div>
  );
}
