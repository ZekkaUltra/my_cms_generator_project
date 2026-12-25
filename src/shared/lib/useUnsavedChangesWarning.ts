import { useEffect, useRef } from "react";
import { useBlocker } from "react-router";

/**
 * Asks before leaving the screen (in-app link or closing the tab) while
 * `active` is true, i.e. while there are unsaved changes.
 *
 * Call the returned `leaveWithoutAsking()` just before navigating away on
 * purpose (after a save or a delete), when the screen's state hasn't had time
 * to update yet.
 */
export function useUnsavedChangesWarning(active: boolean) {
  const bypass = useRef(false);
  const blocker = useBlocker(() => active && !bypass.current);

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("You have unsaved changes. Leave without saving?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!active) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [active]);

  return {
    leaveWithoutAsking() {
      bypass.current = true;
    },
  };
}
