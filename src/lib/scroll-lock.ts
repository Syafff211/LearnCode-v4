/**
 * Reference-counted body scroll locking for overlapping dialogs.
 *
 * Independent overlays must not restore `body.style.overflow` while another
 * overlay is still open. Every acquisition returns an idempotent release.
 */
let activeLocks = 0;
let originalOverflow: string | null = null;

export function acquireBodyScrollLock(): () => void {
  if (typeof document === "undefined" || !document.body) return () => {};

  const body = document.body;
  if (activeLocks === 0) originalOverflow = body.style.overflow;

  activeLocks += 1;
  body.style.overflow = "hidden";

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks = Math.max(0, activeLocks - 1);

    if (activeLocks === 0) {
      body.style.overflow = originalOverflow ?? "";
      originalOverflow = null;
    }
  };
}
