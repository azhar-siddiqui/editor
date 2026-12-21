// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vite-plus/test";

import { createExtensions } from "./extensions";
import { findMatches, getSearchState, type SearchOptions } from "./find-replace";

const OPTIONS: SearchOptions = { query: "", caseSensitive: false, wholeWord: false };

function make(content: string) {
  return new Editor({ extensions: createExtensions(), content });
}

function search(e: Editor, options: Partial<SearchOptions>) {
  e.commands.setSearch({ ...OPTIONS, ...options });
  return getSearchState(e.state)!;
}

describe("find and replace", () => {
  it("finds matches ignoring case by default", () => {
    const e = make("<p>Cat cat CAT</p>");
    expect(search(e, { query: "cat" }).matches).toHaveLength(3);
    expect(search(e, { query: "cat", caseSensitive: true }).matches).toHaveLength(1);
  });

  it("matches whole words only when asked", () => {
    const e = make("<p>cat category cat.</p>");
    expect(search(e, { query: "cat" }).matches).toHaveLength(3);
    expect(search(e, { query: "cat", wholeWord: true }).matches).toHaveLength(2);
  });

  it("finds text across formatting and treats regex characters literally", () => {
    const e = make("<p>he<strong>ll</strong>o (a+b)</p>");
    const [match] = findMatches(e.state.doc, { ...OPTIONS, query: "hello" });
    expect(match && e.state.doc.textBetween(match.from, match.to)).toBe("hello");
    expect(findMatches(e.state.doc, { ...OPTIONS, query: "(a+b)" })).toHaveLength(1);
  });

  it("cycles through matches, wrapping around", () => {
    const e = make("<p>a b a b a</p>");
    e.commands.setTextSelection(1);
    expect(search(e, { query: "a" }).current).toBe(0);
    e.commands.nextMatch();
    expect(getSearchState(e.state)!.current).toBe(1);
    e.commands.previousMatch();
    e.commands.previousMatch();
    expect(getSearchState(e.state)!.current).toBe(2);
  });

  it("replaces the current match and moves on to the next", () => {
    const e = make("<p>one two one</p>");
    e.commands.setTextSelection(1);
    search(e, { query: "one" });
    e.commands.replaceMatch("1");
    expect(e.getText()).toBe("1 two one");
    const state = getSearchState(e.state)!;
    expect(state.matches).toHaveLength(1);
    expect(state.current).toBe(0);
  });

  it("replaces every match in one undo step", () => {
    const e = make("<p>x y x</p><p>x</p>");
    search(e, { query: "x" });
    e.commands.replaceAllMatches("zz");
    expect(e.getText()).toBe("zz y zz\n\nzz");
    expect(getSearchState(e.state)!.matches).toHaveLength(0);
    e.commands.undo();
    expect(e.getText()).toBe("x y x\n\nx");
  });

  it("clears the search", () => {
    const e = make("<p>a a</p>");
    search(e, { query: "a" });
    e.commands.clearSearch();
    expect(getSearchState(e.state)!.matches).toHaveLength(0);
  });
});
