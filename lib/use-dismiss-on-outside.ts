"use client";

import { useEffect, type RefObject } from "react";

/**
 * Closes a transient panel when the user taps outside it or presses Escape.
 *
 * Listens on `pointerdown` in the capture phase, so a child that stops
 * propagation cannot trap the panel open, and nothing is bound while `active`
 * is false.
 *
 * The tap that dismisses is swallowed rather than passed through to whatever
 * sits underneath. On a phone the menu covers the product grid, so letting the
 * click land would close the menu *and* open a product the visitor never meant
 * to tap. One tap closes; the next one acts.
 */
export function useDismissOnOutside(
  active: boolean,
  ref: RefObject<HTMLElement | null>,
  onDismiss: () => void,
) {
  useEffect(() => {
    if (!active) return;

    function handlePointerDown(event: PointerEvent) {
      const container = ref.current;
      if (!container || container.contains(event.target as Node)) return;
      onDismiss();

      // This listener deliberately outlives the effect. onDismiss() flips
      // `active` to false, so the cleanup below runs before the browser has
      // even dispatched the click — releasing it there would let the tap
      // through. It removes itself once the click lands, or after a moment if
      // the gesture turned out to be a scroll and no click ever came.
      let timer = 0;
      const release = () => {
        document.removeEventListener("click", swallow, true);
        window.clearTimeout(timer);
      };
      function swallow(clickEvent: MouseEvent) {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        release();
      }
      document.addEventListener("click", swallow, true);
      timer = window.setTimeout(release, 500);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onDismiss();
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [active, ref, onDismiss]);
}
