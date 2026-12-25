import { PAGE_BORDERS, type PageBorderId } from "./document-presets";

/** Distance from the page's edge to its border, in CSS px: 24 pt, as in Word. */
export const PAGE_BORDER_INSET = 32;
/** Space between the two lines of a double border. */
const DOUBLE_GAP = 4;

export const WATERMARK_FONT = "Arial, sans-serif";
export const WATERMARK_OPACITY = 0.2;

export interface PageBackgroundOptions {
  width: number;
  height: number;
  /** "" for none. */
  watermark: string;
  border: PageBorderId;
}

/**
 * The size of a watermark's text, in CSS px, so that it fits diagonally on the page. The length
 * is estimated from the characters, so the screen, the printout and Word all agree.
 */
export function watermarkSize(text: string, width: number, height: number) {
  const shortSide = Math.min(width, height);
  // Average width of bold letters, in em; Chinese, Japanese and Korean ones are square.
  const em = Array.from(text).reduce((sum, char) => sum + (char > "\u2e80" ? 1 : 0.72), 0);
  // At 45°, text of this length and height takes up (length + height) / √2 each way.
  const fontSize = Math.min((shortSide * 0.85 * Math.SQRT2) / (em + 1), shortSide * 0.2);
  return { fontSize, length: em * fontSize };
}

/** The lines of a page border, as rectangles. */
export function borderLines({ width, height, border }: PageBackgroundOptions) {
  const preset = PAGE_BORDERS.find((option) => option.id === border);
  if (!preset) return [];
  const insets =
    border === "double" ? [PAGE_BORDER_INSET, PAGE_BORDER_INSET + DOUBLE_GAP] : [PAGE_BORDER_INSET];
  return insets.map((inset) => ({
    x: inset,
    y: inset,
    width: width - 2 * inset,
    height: height - 2 * inset,
    strokeWidth: preset.width,
    dash: "dash" in preset ? preset.dash : undefined,
  }));
}

/** Text as an XML attribute or element's content. */
export const escapeXml = (text: string) =>
  text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

/** The watermark and border of one page as a CSS image, for print; null when there is neither. */
export function pageBackgroundImage(
  options: PageBackgroundOptions,
  colors: { watermark: string; border: string },
) {
  const { width, height, watermark } = options;
  const lines = borderLines(options);
  if (!watermark && lines.length === 0) return null;
  const text = watermark
    ? `<text x="${width / 2}" y="${height / 2}" transform="rotate(-45 ${width / 2} ${height / 2})" text-anchor="middle" dominant-baseline="central" font-family="${WATERMARK_FONT}" font-weight="700" font-size="${watermarkSize(watermark, width, height).fontSize}" fill="${colors.watermark}" fill-opacity="${WATERMARK_OPACITY}">${escapeXml(watermark)}</text>`
    : "";
  const rects = lines.map(
    (line) =>
      `<rect x="${line.x}" y="${line.y}" width="${line.width}" height="${line.height}" fill="none" stroke="${colors.border}" stroke-width="${line.strokeWidth}"${line.dash ? ` stroke-dasharray="${line.dash}"` : ""}/>`,
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${text}${rects.join("")}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
