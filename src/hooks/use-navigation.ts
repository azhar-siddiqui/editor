import { useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";

import {
  DEFAULT_PAGE,
  NAV_ITEMS,
  pageForPath,
  pagePath,
  type PageId,
} from "@/components/navigation";

const LAST_PAGE_KEY = "editor-page";

/** The open page (from the router) and a way to switch pages. */
export function useNavigation() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const routerNavigate = useNavigate();
  const current = pageForPath(pathname);
  const navigate = useCallback(
    (page: PageId) => void routerNavigate({ to: pagePath(page) }),
    [routerNavigate],
  );

  return {
    /** The open page's id, or undefined on an unknown path. */
    page: current?.id,
    current,
    navigate,
  };
}

/** The page to open on launch: the last one the user had open, else the default. */
export function lastPage(): PageId {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_PAGE_KEY) ?? "null");
    return NAV_ITEMS.some((item) => item.id === saved) ? saved : DEFAULT_PAGE;
  } catch {
    return DEFAULT_PAGE;
  }
}

/**
 * App-wide navigation behavior, mounted once in the shell: remembers the open page across
 * launches, and ⌘1–⌘9 (Ctrl elsewhere) jump to the pages in navigation order.
 */
export function useNavigationShortcuts() {
  const { page, navigate } = useNavigation();

  useEffect(() => {
    if (!page) return;
    try {
      localStorage.setItem(LAST_PAGE_KEY, JSON.stringify(page));
    } catch {
      // Storage unavailable: start on the default page next time.
    }
  }, [page]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      const item = NAV_ITEMS[Number(e.key) - 1];
      if (!item || e.key === "0") return;
      e.preventDefault();
      navigate(item.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
}
