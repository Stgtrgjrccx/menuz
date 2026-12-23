import { useEffect, useRef } from 'react';

/**
 * While a dish sheet is open, the menu behind it shrinks a little and sinks back
 * (see `.mz-zoom-layer` in index.css). The sheet reports its state here:
 * - open:      the sheet is on screen
 * - isClosing: the sheet is on its way out (background grows back to full size)
 * - pullY:     how far the sheet is being dragged down (background follows the finger)
 */
export function useMenuZoom(open: boolean, isClosing: boolean, pullY: number) {
  const armed = useRef(false);
  const apply = () => {
    if (!armed.current) return;
    const root = document.documentElement;
    if (isClosing) {
      root.style.setProperty('--mz-zoom-t', 'transform 1.4s cubic-bezier(0.16, 1, 0.3, 1)');
      root.style.setProperty('--mz-zoom', '1');
    } else if (pullY > 0) {
      root.style.setProperty('--mz-zoom-t', 'none');
      root.style.setProperty('--mz-zoom', String(0.95 + 0.05 * Math.min(1, pullY / 220)));
    } else {
      root.style.setProperty('--mz-zoom-t', 'transform 0.45s cubic-bezier(0.32, 0.72, 0, 1)');
      root.style.setProperty('--mz-zoom', '0.95');
    }
  };
  const applyRef = useRef(apply);
  // Keep the latest version for the effects below (must stay above them so it runs first).
  useEffect(() => { applyRef.current = apply; });

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    armed.current = false;
    root.style.setProperty('--mz-zoom', '1');
    root.style.setProperty('--mz-zoom-t', 'none');
    root.setAttribute('data-mz-sheet', '');
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => { armed.current = true; applyRef.current(); });
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      armed.current = false;
      root.removeAttribute('data-mz-sheet');
      root.style.removeProperty('--mz-zoom');
      root.style.removeProperty('--mz-zoom-t');
    };
  }, [open]);

  useEffect(() => { applyRef.current(); }, [isClosing, pullY]);
}
