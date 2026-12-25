const colorCache = new Map<string, string>();

/**
 * Resolves any CSS color (tokens, color-mix, oklch) to a hex for Word and print, using the light
 * palette as printed on paper. Translucent colors are blended onto white.
 */
export function hexColor(css: string): string {
  const cached = colorCache.get(css);
  if (cached) return cached;

  const root = document.documentElement;
  const wasDark = root.classList.contains("dark");
  // Read the light palette; style is recomputed synchronously, so nothing repaints.
  if (wasDark) root.classList.remove("dark");
  const probe = document.createElement("span");
  probe.style.color = css;
  document.body.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  if (wasDark) root.classList.add("dark");

  let hex = parseCssColor(computed) ?? "000000";
  const canvas = hex === "000000" && !isBlack(computed) ? document.createElement("canvas") : null;
  if (canvas) canvas.width = canvas.height = 1;
  const context = canvas?.getContext("2d", { willReadFrequently: true });
  if (context) {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 1, 1);
    context.fillStyle = computed;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
    hex = [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  colorCache.set(css, hex);
  return hex;
}

const isBlack = (css: string) => parseCssColor(css) === "000000";

const toHex = (channels: number[]) =>
  channels
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

/** sRGB (0–1, already gamma-encoded) blended onto white by alpha. */
const onWhite = (rgb: number[], alpha: number) => rgb.map((v) => v * alpha + (1 - alpha));

const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function oklabToSrgb(l: number, a: number, b: number) {
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map(gamma);
}

/**
 * A computed CSS color (hex, rgb(), color(srgb), oklab(), oklch()) as hex on white, or null when
 * the syntax isn't one of these. Done in code because older WebKit canvases can't parse oklch.
 */
function parseCssColor(css: string): string | null {
  const value = css.trim().toLowerCase();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value);
  if (hexMatch) {
    const digits = hexMatch[1]!;
    return digits.length === 3 ? digits.replace(/./g, "$&$&") : digits;
  }
  const fn = /^([a-z]+)\((.*)\)$/.exec(value);
  if (!fn) return null;
  const [, name = "", body = ""] = fn;
  const [channelPart = "", alphaPart] = body.replace(/,/g, " ").split("/");
  const parts = channelPart.trim().split(/\s+/);
  const num = (part: string | undefined, percentScale = 1) => {
    if (!part || part === "none") return 0;
    return part.endsWith("%") ? (Number.parseFloat(part) / 100) * percentScale : Number(part);
  };
  // rgba(r, g, b, a) carries the alpha as a fourth channel.
  const alphaText = alphaPart?.trim() ?? (parts.length === 4 ? parts.pop() : undefined);
  const alpha = alphaText === undefined ? 1 : num(alphaText, 1);
  if (Number.isNaN(alpha)) return null;

  let rgb: number[];
  switch (name) {
    case "rgb":
    case "rgba":
      rgb = parts.slice(0, 3).map((part) => num(part, 255) / 255);
      break;
    case "color":
      if (parts[0] !== "srgb") return null;
      rgb = parts.slice(1, 4).map((part) => num(part, 1));
      break;
    case "oklab":
      rgb = oklabToSrgb(num(parts[0], 1), num(parts[1], 0.4), num(parts[2], 0.4));
      break;
    case "oklch": {
      const chroma = num(parts[1], 0.4);
      const hue = (num(parts[2]) * Math.PI) / 180;
      rgb = oklabToSrgb(num(parts[0], 1), chroma * Math.cos(hue), chroma * Math.sin(hue));
      break;
    }
    default:
      return null;
  }
  if (rgb.length !== 3 || rgb.some(Number.isNaN)) return null;
  return toHex(onWhite(rgb, alpha));
}
