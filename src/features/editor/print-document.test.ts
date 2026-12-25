// @vitest-environment happy-dom
import { expect, it } from "vite-plus/test";

import { FIELD_CHARS, marginBands, type HeaderFooterSettings } from "./header-footer";
import { preparePrint } from "./print-document";
import { useDocumentSettings } from "./use-document-settings";

it("prints each kind of page's header at its distance from the edge", () => {
  const settings: HeaderFooterSettings = {
    ...useDocumentSettings.getInitialState(),
    differentFirstPage: true,
    firstHeader: { text: "Cover", align: "center" },
    headerText: "Report",
    headerRuns: [
      { text: "Rep", marks: [{ type: "bold" }, { type: "italic" }] },
      { text: "ort", marks: [{ type: "bold" }, { type: "textStyle", attrs: { color: "red" } }] },
    ],
    footerRuns: undefined,
    footerText: `Page ${FIELD_CHARS.page} of ${FIELD_CHARS.pages}`,
  };
  const size = { width: 794, height: 1123 };
  preparePrint({
    html: "<p>Text</p>",
    title: "T",
    ...size,
    orientation: "portrait",
    sizes: { portrait: size, landscape: { width: 1123, height: 794 } },
    marginTop: 96,
    marginBottom: 96,
    marginLeft: 96,
    marginRight: 96,
    variables: { "--doc-page-color": "#fef9e8" },
    watermark: "A & B",
    pageBorder: "double",
    margins: marginBands(settings),
    headerOffset: 47,
    footerOffset: 30,
    oddEven: false,
    pageNumberStyle: "decimal",
    pageNumberStart: 1,
    fieldLabels: [],
  });
  // happy-dom has no margin boxes, like WebKit: the background repeats on <html> there.
  expect(document.documentElement.style.getPropertyValue("--doc-print-background")).toMatch(
    /^#fef9e8 url\(.*0 0 \/ 100% auto repeat-y$/,
  );
  const css = document.querySelector("#doc-print-root style")?.textContent ?? "";
  const first = css.slice(css.indexOf("@page :first"));
  expect(first).toContain(
    '@top-center { content: "Cover"; vertical-align: top; padding-top: 47px;',
  );
  expect(first).not.toContain("Report");
  // One box can't format parts of its text: it has what all of the text has.
  const left = /@top-left \{[^}]*\}/.exec(css)?.[0];
  expect(left).toContain('content: "Rep" "ort"');
  expect(left).toContain("font-weight: 700;");
  expect(left).not.toMatch(/italic|red/);
  expect(css).toContain(
    '@bottom-left { content: "Page " counter(page, decimal) " of " counter(pages); vertical-align: bottom; padding-bottom: 30px;',
  );
  // The page background covers the sheet of each orientation.
  const landscape = css.slice(css.indexOf("@page doc-landscape"));
  expect(landscape).toContain("background-color: #fef9e8;");
  const image = decodeURIComponent(/svg\+xml,([^"]*)/.exec(landscape)?.[1] ?? "");
  expect(image).toContain('width="1123" height="794"');
  expect(image).toContain(">A &#38; B</text>");
  expect(image.match(/<rect/g)).toHaveLength(2);
});
