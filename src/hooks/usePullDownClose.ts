import { useRef, useState } from 'react';

/**
 * Pull-down-to-close for bottom sheets. Attach `scrollProps` to the scrolling area and `sheetStyle` to the sheet.
 * Works only when the content is scrolled to the very top, so normal scrolling is never stolen.
 */
export function usePullDownClose(onClose: () => void, threshold = 90) {
  const startY = useRef<number | null>(null);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);

  const scrollProps = {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      startY.current = e.currentTarget.scrollTop <= 0 ? e.touches[0].clientY : null;
    },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      if (startY.current === null) return;
      const d = e.touches[0].clientY - startY.current;
      if (d > 0 && e.currentTarget.scrollTop <= 0) { setDragging(true); setDy(d * 0.7); }
      else if (d <= 0) { setDy(0); setDragging(false); }
    },
    onTouchEnd: () => {
      if (startY.current !== null && dy > threshold) onClose();
      startY.current = null;
      setDy(0);
      setDragging(false);
    }
  };

  const sheetStyle: React.CSSProperties = {
    transform: dy ? `translateY(${dy}px)` : undefined,
    transition: dragging ? 'none' : 'transform 220ms cubic-bezier(.16,1,.3,1)'
  };
  return { scrollProps, sheetStyle, pulling: dy > 0 };
}
