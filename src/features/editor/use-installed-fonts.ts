import { useState } from "react";

import { DOCUMENT_FONTS, type FontOption } from "./document-presets";

const SAMPLE = "mmmmmmmmmmlli1WQ@#";
const BASES = ["monospace", "serif", "sans-serif"] as const;

let cache: FontOption[] | null = null;

/** Whether `family` is installed: text set in it measures differently from every fallback. */
function isInstalled(context: CanvasRenderingContext2D, family: string) {
  return BASES.some((base) => {
    context.font = `72px ${base}`;
    const fallback = context.measureText(SAMPLE).width;
    context.font = `72px "${family}", ${base}`;
    return context.measureText(SAMPLE).width !== fallback;
  });
}

/** The fonts to offer: every bundled font, and the "installed" ones present on this machine. */
export function availableFonts(): FontOption[] {
  if (cache) return cache;
  const context = document.createElement("canvas").getContext("2d");
  cache = DOCUMENT_FONTS.filter((font) => {
    if (font.group !== "installed") return true;
    if (!context) return false;
    const family = font.value.split(",")[0]?.trim() ?? "";
    return isInstalled(context, family);
  });
  return cache;
}

/** The font list for menus, checked once per session. */
export function useInstalledFonts(): FontOption[] {
  const [fonts] = useState(availableFonts);
  return fonts;
}
