import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";

import type { Orientation } from "./document-presets";

/**
 * Sections, as in Word: runs of pages with the same orientation. The first section's orientation
 * is the document setting (Layout › Orientation › Whole document); each `sectionBreak` node
 * starts a new page and a new section with its own orientation. Positions here are top-level:
 * between the document's direct children.
 */

export interface Section {
  /** Top-level position the section starts at (its section break, if any). */
  from: number;
  to: number;
  orientation: Orientation;
}

const isBreak = (node: ProseMirrorNode | null | undefined) =>
  node?.type.name === "pageBreak" || node?.type.name === "sectionBreak";

export function sectionsOf(doc: ProseMirrorNode, first: Orientation): Section[] {
  const sections: Section[] = [];
  let from = 0;
  let orientation = first;
  doc.forEach((node, offset) => {
    if (node.type.name !== "sectionBreak") return;
    if (offset > from) sections.push({ from, to: offset, orientation });
    from = offset;
    orientation = node.attrs.orientation as Orientation;
  });
  sections.push({ from, to: doc.content.size, orientation });
  return sections;
}

/** The section number, from 1, of every page, given where each page's first block starts. */
export function pageSections(
  doc: ProseMirrorNode,
  first: Orientation,
  startPositions: (number | null)[],
): number[] {
  const starts = sectionsOf(doc, first).map((section) => section.from);
  let current = 1;
  return startPositions.map((pos) => {
    // A page without a start continues the block, and so the section, of the page before it.
    if (pos !== null) current = Math.max(1, starts.filter((from) => from <= pos).length);
    return current;
  });
}

/** The orientation of the section that top-level position `pos` is in. */
export function orientationAt(doc: ProseMirrorNode, pos: number, first: Orientation) {
  let orientation = first;
  for (const section of sectionsOf(doc, first))
    if (section.from <= pos) orientation = section.orientation;
  return orientation;
}

/** Orientations used anywhere in the document. */
export function orientationsOf(doc: ProseMirrorNode, first: Orientation): Set<Orientation> {
  return new Set(sectionsOf(doc, first).map((section) => section.orientation));
}

/**
 * The page or section break sitting at a top-level position: right after it (the usual place,
 * just before the block that starts the page) or right before it. Null when there is none.
 */
function breakAt(doc: ProseMirrorNode, pos: number) {
  if (pos < doc.content.size && isBreak(doc.nodeAt(pos))) return pos;
  if (pos > 0 && isBreak(doc.resolve(pos).nodeBefore)) return pos - 1;
  return null;
}

/** Turns section breaks that don't change the orientation into plain page breaks. */
function normalize(tr: Transaction, first: Orientation) {
  const { pageBreak } = tr.doc.type.schema.nodes;
  let current = first;
  tr.doc.forEach((node, offset) => {
    if (node.type.name !== "sectionBreak") return;
    const orientation = node.attrs.orientation as Orientation;
    if (orientation === current) tr.setNodeMarkup(offset, pageBreak);
    else current = orientation;
  });
}

export interface OrientationChange {
  /** Top-level position the change starts at; 0 for the start of the document. */
  from: number;
  /** Top-level position after the changed pages, or null for "to the end". */
  to: number | null;
  orientation: Orientation;
}

/**
 * Makes the pages from `from` up to `to` (or the end) portrait or landscape, adding, changing or
 * removing section breaks. Returns the transaction and the new first-section orientation.
 */
export function setOrientation(
  state: EditorState,
  first: Orientation,
  { from, to, orientation }: OrientationChange,
): { tr: Transaction; first: Orientation } {
  const { doc } = state;
  const { sectionBreak, pageBreak } = doc.type.schema.nodes;
  const tr = state.tr;
  const end = doc.content.size;
  const until = to === null || to >= end ? null : to;
  const fromBreak = from > 0 ? breakAt(doc, from) : null;
  const toBreak = until === null ? null : breakAt(doc, until);
  let nextFirst = first;

  const ensureBreak = (pos: number, at: number | null, value: Orientation) => {
    if (at !== null) tr.setNodeMarkup(at, sectionBreak, { orientation: value });
    else tr.insert(pos, sectionBreak!.create({ orientation: value }));
  };

  // Back to front, so earlier positions stay valid.
  if (until !== null) {
    // The pages after the change keep the orientation they had.
    const after = orientationAt(doc, toBreak ?? until, first);
    if (after !== orientation || toBreak !== null) ensureBreak(until, toBreak, after);
  }

  // Section breaks inside the changed pages go; their page breaks stay.
  const start = fromBreak ?? from;
  const stop = toBreak ?? until ?? end;
  doc.forEach((node, offset) => {
    if (node.type.name === "sectionBreak" && offset > start && offset < stop)
      tr.setNodeMarkup(offset, pageBreak);
  });

  if (from === 0) {
    nextFirst = orientation;
    // A section break at the very start would override the document's orientation.
    if (doc.firstChild?.type.name === "sectionBreak") tr.setNodeMarkup(0, pageBreak);
  } else {
    const before = orientationAt(doc, start - 1, first);
    if (before !== orientation || fromBreak !== null) ensureBreak(from, fromBreak, orientation);
  }

  normalize(tr, nextFirst);
  return { tr, first: nextFirst };
}
