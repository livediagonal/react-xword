import { useEffect, useState } from "react";

/**
 * The one place the mobile breakpoint is defined in JS. Must stay in step with
 * the `768px` media queries in the stylesheets — above it the clue lists show
 * and the real keyboard is used, below it the virtual keyboard takes over.
 */
export const TOUCH_LAYOUT_QUERY = "(max-width: 767px)";

/**
 * Tracks the mobile breakpoint reactively.
 *
 * This used to be a one-shot `window.innerWidth` read on mount, so rotating a
 * device or resizing across the breakpoint left the solver rendering the wrong
 * layout — a virtual keyboard on a desktop-width window, or clue lists with no
 * keyboard on a phone — until the component remounted.
 */
export function useIsTouchLayout(): boolean {
  const [isTouchLayout, setIsTouchLayout] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(TOUCH_LAYOUT_QUERY).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(TOUCH_LAYOUT_QUERY);
    const update = () => setIsTouchLayout(query.matches);

    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return isTouchLayout;
}
