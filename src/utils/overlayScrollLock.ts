/**
 * While any pop-up, sheet or full-screen game is open, the page behind it must not scroll.
 * Anything marked data-mz-overlay (or role="dialog") counts. The page's scrollers carry the class
 * "mz-scroll-root"; CSS freezes them while an overlay exists.
 */
export function installOverlayScrollLock() {
  if (typeof document === 'undefined') return;
  const w = window as any;
  if (w.__mzScrollLock) return;
  w.__mzScrollLock = true;
  const root = document.documentElement;
  let raf = 0;
  const check = () => {
    raf = 0;
    const open = !!document.querySelector('[data-mz-overlay], [role="dialog"]');
    root.classList.toggle('mz-overlay-open', open);
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(check); };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  check();
}
