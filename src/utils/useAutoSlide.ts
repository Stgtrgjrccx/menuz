import { useEffect, useRef, useState } from 'react';

/**
 * Moves a photo gallery to its next photo every `ms` milliseconds.
 * - restarts the countdown whenever the photo changes (so a swipe or tap gets a full 3 s)
 * - only runs while the gallery is on screen and the tab is visible (many cards stay cheap)
 * - stops while `paused` is true (e.g. a full-screen viewer is open)
 * Attach the returned ref to the gallery's outer element.
 */
export function useAutoSlide<T extends HTMLElement>(count: number, index: number, next: () => void, opts: { ms?: number; paused?: boolean } = {}) {
  const { ms = 3000, paused = false } = opts;
  const ref = useRef<T>(null);
  const [onScreen, setOnScreen] = useState(true);
  const nextRef = useRef(next);
  nextRef.current = next;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (count < 2 || paused || !onScreen) return;
    const t = window.setTimeout(() => { if (!document.hidden) nextRef.current(); }, ms);
    return () => window.clearTimeout(t);
  }, [count, index, paused, onScreen, ms]);

  return ref;
}
