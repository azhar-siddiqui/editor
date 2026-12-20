import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type Platform = "macos" | "windows" | "linux" | "web";

function detectPlatform(): Platform {
  if (!isTauri()) return "web";
  const ua = navigator.userAgent;
  if (/Mac/i.test(ua)) return "macos";
  if (/Win/i.test(ua)) return "windows";
  return "linux";
}

export const platform = detectPlatform();
export const isDesktop = platform !== "web";
/** True on a Mac, in the desktop app or a browser: Tiptap's and the app's Mod key is ⌘ there. */
const isApple = /Mac|iPhone|iPad/i.test(navigator.userAgent);
export const modKey = isApple ? "⌘" : "Ctrl";

type WindowState = { maximized: boolean; fullscreen: boolean; focused: boolean };

export function useWindowState(): WindowState {
  const [state, setState] = useState<WindowState>({
    maximized: false,
    fullscreen: false,
    focused: true,
  });

  useEffect(() => {
    if (!isDesktop) return;
    const win = getCurrentWindow();
    let disposed = false;
    const unlisteners: Array<() => void> = [];
    const track = (p: Promise<() => void>) => {
      void p.then((fn) => (disposed ? fn() : unlisteners.push(fn)));
    };

    const sync = async () => {
      const [maximized, fullscreen, focused] = await Promise.all([
        win.isMaximized(),
        win.isFullscreen(),
        win.isFocused(),
      ]);
      if (!disposed) setState({ maximized, fullscreen, focused });
    };

    void sync();
    track(win.onResized(() => void sync()));
    track(win.onFocusChanged(({ payload }) => setState((s) => ({ ...s, focused: payload }))));

    return () => {
      disposed = true;
      unlisteners.forEach((fn) => fn());
    };
  }, []);

  return state;
}

export const appWindow = {
  minimize: () => isDesktop && void getCurrentWindow().minimize(),
  toggleMaximize: () => isDesktop && void getCurrentWindow().toggleMaximize(),
  close: () => isDesktop && void getCurrentWindow().close(),
  startDragging: () => isDesktop && void getCurrentWindow().startDragging(),
  /** Show and focus the window. It starts hidden (tauri.conf.json) to avoid an unstyled frame. */
  reveal: () => {
    if (!isDesktop) return;
    const win = getCurrentWindow();
    void win.show().then(() => win.setFocus());
  },
};
