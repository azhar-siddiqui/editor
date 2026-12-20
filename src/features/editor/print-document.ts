/**
 * Prints the document like a word processor: only the page content, at the real page size and
 * margins, paginated by the print engine. Saving as PDF goes through the same system dialog
 * ("Save as PDF" on macOS, "Microsoft Print to PDF" on Windows, "Save as PDF" in browsers).
 *
 * The app hides itself in print (editor.css) and shows a print-only copy of the document that
 * is filled here right before printing. On macOS, Tauri swaps `window.print` for its native
 * print sheet (needs the `core:webview:allow-print` capability); it returns a promise there.
 */

const ROOT_ID = "doc-print-root";

export interface PrintSetup {
  /** The document's HTML, from `editor.getHTML()`. */
  html: string;
  /** Suggested file name for "Save as PDF". */
  title: string;
  /** Page size and margins in CSS pixels. */
  width: number;
  height: number;
  marginX: number;
  marginY: number;
  /** Design tab variables: --doc-heading-color, --doc-body-font, … */
  variables: Record<string, string>;
}

function printRoot() {
  let root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement("div");
    root.id = ROOT_ID;
    root.setAttribute("aria-hidden", "true");
    document.body.append(root);
  }
  return root;
}

/** Puts the current document into the print-only copy. Safe to call repeatedly. */
export function preparePrint(setup: PrintSetup) {
  const root = printRoot();

  const page = document.createElement("style");
  page.textContent = `@page { size: ${setup.width}px ${setup.height}px; margin: ${setup.marginY}px ${setup.marginX}px; }`;

  const content = document.createElement("div");
  content.className = "doc-content";
  // The HTML comes from the editor's own schema, so it holds only the nodes the editor allows.
  content.innerHTML = setup.html;

  root.replaceChildren(page, content);
  for (const [name, value] of Object.entries(setup.variables)) root.style.setProperty(name, value);
}

/** Opens the system print dialog for the document. */
export async function printDocument(setup: PrintSetup) {
  preparePrint(setup);

  // The browser and macOS use the page title as the PDF's file name.
  // Tauri's native print sheet may not fire afterprint, so also restore once print() returns.
  const previousTitle = document.title;
  document.title = setup.title;
  const restoreTitle = () => (document.title = previousTitle);
  window.addEventListener("afterprint", restoreTitle, { once: true });

  try {
    const result: unknown = window.print();
    if (result instanceof Promise) await result;
  } finally {
    window.removeEventListener("afterprint", restoreTitle);
    restoreTitle();
  }
}
