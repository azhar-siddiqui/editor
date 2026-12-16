import { useEffect, useState } from "react";

/**
 * True only with a real hover pointer (mouse, trackpad). Touch screens fire a sticky `:hover`
 * on tap, so gate hover-only effects (like a range preview) behind this.
 */
export function useHoverCapable() {
  const [canHover, setCanHover] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return canHover;
}
