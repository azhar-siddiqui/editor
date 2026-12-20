/**
 * Appearance options (accent color, radius, font, layout) on top of light/dark mode.
 * Saved per device in localStorage and applied as CSS variables / data attributes on <html>.
 * index.html re-applies the saved `vars` and `attrs` before first paint, so there is no flash.
 */

export const APPEARANCE_STORAGE_KEY = "editor-appearance";

export const ACCENTS = [
  { id: "indigo", label: "Indigo", hue: 277 },
  { id: "violet", label: "Violet", hue: 300 },
  { id: "blue", label: "Blue", hue: 250 },
  { id: "teal", label: "Teal", hue: 190 },
  { id: "emerald", label: "Emerald", hue: 160 },
  { id: "orange", label: "Orange", hue: 45 },
  { id: "rose", label: "Rose", hue: 15 },
  { id: "pink", label: "Pink", hue: 350 },
] as const;

export const RADII = [
  { id: "none", label: "None", value: "0rem" },
  { id: "sm", label: "Small", value: "0.375rem" },
  { id: "md", label: "Medium", value: "0.625rem" },
  { id: "lg", label: "Large", value: "0.875rem" },
] as const;

export const FONTS = [
  { id: "inter", label: "Inter", family: '"Inter Variable", sans-serif' },
  { id: "geist", label: "Geist", family: '"Geist Variable", sans-serif' },
  { id: "system", label: "System", family: "system-ui, -apple-system, sans-serif" },
] as const;

export const LAYOUTS = [
  { id: "inset", label: "Inset", description: "Content floats in a rounded panel" },
  { id: "classic", label: "Classic", description: "Full-height sidebar with a divider" },
  { id: "floating", label: "Floating", description: "Sidebar floats as a card" },
  { id: "rail", label: "Rail", description: "Icon-only sidebar, more room for content" },
  { id: "topnav", label: "Top nav", description: "Navigation in a bar under the title bar" },
  { id: "dock", label: "Dock", description: "Floating dock at the bottom, full-width content" },
] as const;

type LayoutTraits = {
  /** shadcn <Sidebar variant>, or null when the layout has no sidebar. */
  sidebar: "inset" | "sidebar" | "floating" | null;
  /** Sidebar is always collapsed to icons. */
  railOnly: boolean;
  /** Show the sidebar collapse button in page headers. */
  sidebarToggle: boolean;
  /** Title bar draws a divider under itself. */
  titleBarBorder: boolean;
  /** Outermost app surface. */
  frame: "sidebar" | "background";
  /** Navigation lives in a floating dock at the bottom of the content. */
  dock: boolean;
};

export const LAYOUT_TRAITS: Record<LayoutId, LayoutTraits> = {
  inset: {
    sidebar: "inset",
    railOnly: false,
    sidebarToggle: true,
    titleBarBorder: false,
    frame: "sidebar",
    dock: false,
  },
  classic: {
    sidebar: "sidebar",
    railOnly: false,
    sidebarToggle: true,
    titleBarBorder: true,
    frame: "background",
    dock: false,
  },
  floating: {
    sidebar: "floating",
    railOnly: false,
    sidebarToggle: true,
    titleBarBorder: true,
    frame: "background",
    dock: false,
  },
  rail: {
    sidebar: "sidebar",
    railOnly: true,
    sidebarToggle: false,
    titleBarBorder: true,
    frame: "background",
    dock: false,
  },
  topnav: {
    sidebar: null,
    railOnly: false,
    sidebarToggle: false,
    titleBarBorder: false,
    frame: "background",
    dock: false,
  },
  dock: {
    sidebar: null,
    railOnly: false,
    sidebarToggle: false,
    titleBarBorder: true,
    frame: "background",
    dock: true,
  },
};

export type AccentId = (typeof ACCENTS)[number]["id"];
export type RadiusId = (typeof RADII)[number]["id"];
export type FontId = (typeof FONTS)[number]["id"];
export type LayoutId = (typeof LAYOUTS)[number]["id"];

export type Appearance = { accent: AccentId; radius: RadiusId; font: FontId; layout: LayoutId };

export const DEFAULT_APPEARANCE: Appearance = {
  accent: "indigo",
  radius: "md",
  font: "inter",
  layout: "inset",
};

const pick = <T extends { id: string }>(list: readonly T[], id: unknown, fallback: string) =>
  list.find((o) => o.id === id) ?? list.find((o) => o.id === fallback)!;

/** CSS variables and <html> data attributes for an appearance. */
export function resolveAppearance(a: Appearance) {
  return {
    vars: {
      "--brand-hue": String(pick(ACCENTS, a.accent, DEFAULT_APPEARANCE.accent).hue),
      "--radius": pick(RADII, a.radius, DEFAULT_APPEARANCE.radius).value,
      "--app-font": pick(FONTS, a.font, DEFAULT_APPEARANCE.font).family,
    },
    attrs: { "data-layout": pick(LAYOUTS, a.layout, DEFAULT_APPEARANCE.layout).id },
  };
}

export function applyAppearance(a: Appearance) {
  const root = document.documentElement;
  const { vars, attrs } = resolveAppearance(a);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  for (const [k, v] of Object.entries(attrs)) root.setAttribute(k, v);
}

export function loadAppearance(): Appearance {
  try {
    const saved = JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY) ?? "{}");
    return {
      accent: pick(ACCENTS, saved.accent, DEFAULT_APPEARANCE.accent).id,
      radius: pick(RADII, saved.radius, DEFAULT_APPEARANCE.radius).id,
      font: pick(FONTS, saved.font, DEFAULT_APPEARANCE.font).id,
      layout: pick(LAYOUTS, saved.layout, DEFAULT_APPEARANCE.layout).id,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function saveAppearance(a: Appearance) {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify({ ...a, ...resolveAppearance(a) }));
  } catch {
    // Storage unavailable (private mode): the choice still applies for this session.
  }
}
