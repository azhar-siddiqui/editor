import { Extension, type CommandProps } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export interface SearchOptions {
  query: string;
  caseSensitive: boolean;
  wholeWord: boolean;
}

export interface SearchMatch {
  from: number;
  to: number;
}

interface SearchState extends SearchOptions {
  matches: SearchMatch[];
  /** Index of the current match, or -1 when there is none. */
  current: number;
  decorations: DecorationSet;
}

type SearchMeta =
  | { type: "search"; options: SearchOptions }
  | { type: "select"; index: number }
  | { type: "clear" };

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    findReplace: {
      /** Highlights every match and makes the first one at or after the cursor current. */
      setSearch: (options: SearchOptions) => ReturnType;
      clearSearch: () => ReturnType;
      /** Selects the next match (wrapping around) and scrolls to it. */
      nextMatch: () => ReturnType;
      previousMatch: () => ReturnType;
      /** Replaces the current match and moves on to the next one. */
      replaceMatch: (replacement: string) => ReturnType;
      /** Replaces every match in one undo step. */
      replaceAllMatches: (replacement: string) => ReturnType;
    };
  }
}

export const findReplaceKey = new PluginKey<SearchState>("findReplace");

const EMPTY_OPTIONS: SearchOptions = { query: "", caseSensitive: false, wholeWord: false };

// Stands in for inline nodes that aren't text (page numbers, images), so no match spans them.
const OBJECT_CHAR = "\uFFFC";

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Every match of the query in the document's text, in document order. */
export function findMatches(doc: ProseMirrorNode, options: SearchOptions): SearchMatch[] {
  if (!options.query) return [];
  const body = escapeRegExp(options.query);
  const pattern = options.wholeWord ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body;
  const regex = new RegExp(pattern, options.caseSensitive ? "gu" : "giu");
  const matches: SearchMatch[] = [];

  doc.descendants((block, blockPos) => {
    if (!block.isTextblock) return true;
    let text = "";
    // positions[i] is the document position of text[i].
    const positions: number[] = [];
    block.forEach((child, offset) => {
      const start = blockPos + 1 + offset;
      const content = child.isText ? (child.text ?? "") : OBJECT_CHAR;
      for (let i = 0; i < content.length; i++) positions.push(start + i);
      text += content;
    });
    for (const match of text.matchAll(regex)) {
      if (!match[0]) continue;
      const first = positions[match.index];
      const last = positions[match.index + match[0].length - 1];
      if (first !== undefined && last !== undefined) matches.push({ from: first, to: last + 1 });
    }
    return false;
  });
  return matches;
}

/** The first match that starts at or after `pos`, wrapping to the first; -1 with none. */
function matchFrom(matches: SearchMatch[], pos: number) {
  if (matches.length === 0) return -1;
  const index = matches.findIndex((m) => m.from >= pos);
  return index === -1 ? 0 : index;
}

function decorate(doc: ProseMirrorNode, matches: SearchMatch[], current: number) {
  return DecorationSet.create(
    doc,
    matches.map((m, i) =>
      Decoration.inline(m.from, m.to, {
        class: i === current ? "search-match search-match-current" : "search-match",
      }),
    ),
  );
}

function build(doc: ProseMirrorNode, options: SearchOptions, current: number): SearchState {
  const matches = findMatches(doc, options);
  const index = matches.length === 0 ? -1 : Math.min(Math.max(current, 0), matches.length - 1);
  return { ...options, matches, current: index, decorations: decorate(doc, matches, index) };
}

/** The search the editor holds: query, options, matches and the current one. */
export function getSearchState(state: EditorState) {
  return findReplaceKey.getState(state);
}

export const FindReplace = Extension.create({
  name: "findReplace",

  addProseMirrorPlugins() {
    return [
      new Plugin<SearchState>({
        key: findReplaceKey,
        state: {
          init: (_, { doc }) => build(doc, EMPTY_OPTIONS, -1),
          apply(tr, previous, _oldState, newState) {
            const meta = tr.getMeta(findReplaceKey) as SearchMeta | undefined;
            if (meta?.type === "clear") return build(newState.doc, EMPTY_OPTIONS, -1);
            if (meta?.type === "search") {
              const matches = findMatches(newState.doc, meta.options);
              const index = matchFrom(matches, newState.selection.from);
              return build(newState.doc, meta.options, index);
            }
            if (meta?.type === "select") return build(newState.doc, previous, meta.index);
            if (!tr.docChanged || !previous.query) return previous;
            // Keep the current match where it was: the first one at or after its old start.
            const old = previous.matches[previous.current];
            const matches = findMatches(newState.doc, previous);
            const index = old ? matchFrom(matches, tr.mapping.map(old.from, -1)) : -1;
            return build(newState.doc, previous, index);
          },
        },
        props: {
          decorations: (state) => findReplaceKey.getState(state)?.decorations,
        },
      }),
    ];
  },

  addCommands() {
    const select =
      (step: 1 | -1) =>
      () =>
      ({ state, tr, dispatch }: CommandProps) => {
        const search = findReplaceKey.getState(state);
        if (!search || search.matches.length === 0) return false;
        const count = search.matches.length;
        const index =
          search.current === -1
            ? step === 1
              ? 0
              : count - 1
            : (search.current + step + count) % count;
        const match = search.matches[index]!;
        if (dispatch) {
          tr.setMeta(findReplaceKey, { type: "select", index } satisfies SearchMeta)
            .setSelection(TextSelection.create(tr.doc, match.from, match.to))
            .scrollIntoView();
        }
        return true;
      };

    return {
      setSearch:
        (options) =>
        ({ tr, dispatch }) => {
          if (dispatch)
            tr.setMeta(findReplaceKey, { type: "search", options } satisfies SearchMeta);
          return true;
        },

      clearSearch:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) tr.setMeta(findReplaceKey, { type: "clear" } satisfies SearchMeta);
          return true;
        },

      nextMatch: select(1),
      previousMatch: select(-1),

      replaceMatch:
        (replacement) =>
        ({ state, tr, dispatch }) => {
          const search = findReplaceKey.getState(state);
          const match = search?.matches[search.current];
          if (!match) return false;
          if (dispatch) {
            if (replacement) tr.insertText(replacement, match.from, match.to);
            else tr.delete(match.from, match.to);
            const after = tr.mapping.map(match.to);
            tr.setSelection(TextSelection.create(tr.doc, after)).scrollIntoView();
          }
          return true;
        },

      replaceAllMatches:
        (replacement) =>
        ({ state, tr, dispatch }) => {
          const search = findReplaceKey.getState(state);
          if (!search || search.matches.length === 0) return false;
          if (dispatch) {
            // Back to front, so earlier positions stay valid.
            for (const match of [...search.matches].reverse()) {
              if (replacement) tr.insertText(replacement, match.from, match.to);
              else tr.delete(match.from, match.to);
            }
          }
          return true;
        },
    };
  },
});
