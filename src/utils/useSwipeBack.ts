import { useCallback, useRef, useState } from 'react';

/**
 * iPhone-style "swipe from the left edge to go back".
 * Put `handlers` and `style` on the page's outermost element. The page follows the finger,
 * then slides off and calls `onBack` once the swipe is far enough; otherwise it springs back.
 */
export function useSwipeBack(onBack: () => void, enabled = true) {
  const [dx, setDx] = useState(0);
  const [settling, setSettling] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const tracking = useRef(false);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || settling) return;
      const t = e.touches[0];
      // Only a swipe that begins at the very left edge of the screen counts.
      start.current = t.clientX <= 28 ? { x: t.clientX, y: t.clientY } : null;
      tracking.current = false;
    },
    [enabled, settling]
  );

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    const s = start.current;
    if (!s) return;
    const t = e.touches[0];
    const mx = t.clientX - s.x;
    const my = t.clientY - s.y;
    if (!tracking.current) {
      if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) {
        start.current = null; // it is a normal vertical scroll
        return;
      }
      if (mx > 8) tracking.current = true;
    }
    if (tracking.current) setDx(Math.max(0, mx));
  }, []);

  const finish = useCallback(() => {
    if (!tracking.current) {
      start.current = null;
      return;
    }
    tracking.current = false;
    start.current = null;
    setSettling(true);
    if (dx > Math.min(110, window.innerWidth * 0.28)) {
      setDx(window.innerWidth);
      window.setTimeout(() => {
        onBack();
        setDx(0);
        setSettling(false);
      }, 220);
    } else {
      setDx(0);
      window.setTimeout(() => setSettling(false), 220);
    }
  }, [dx, onBack]);

  const style: React.CSSProperties =
    dx > 0 || settling
      ? {
          transform: `translateX(${dx}px)`,
          transition: settling ? 'transform 220ms ease-out' : 'none',
          boxShadow: dx > 0 ? '-10px 0 30px rgba(0,0,0,0.18)' : undefined
        }
      : {};

  return { style, handlers: { onTouchStart, onTouchMove, onTouchEnd: finish, onTouchCancel: finish } };
}
