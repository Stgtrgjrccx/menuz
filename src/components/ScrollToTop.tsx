import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/** A small arrow at the bottom-left that appears after scrolling down and takes you back to the top. On every page. */
export const ScrollToTop: React.FC = () => {
  const [show, setShow] = useState(false);
  const target = useRef<Element | null>(null);

  useEffect(() => {
    const onScroll = (e: Event) => {
      const t = e.target as Element | Document;
      const el = t === document ? (document.scrollingElement as Element) : (t as Element);
      if (!el || typeof (el as any).scrollTop !== 'number') return;
      // Ignore tiny inner scrollers (carousels, chip rows): only count tall, vertical scrollers.
      if (el.clientHeight < 300) return;
      target.current = el;
      setShow((el as any).scrollTop > 420);
    };
    const reset = () => { target.current = null; setShow(false); };
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('hashchange', reset);
    return () => { document.removeEventListener('scroll', onScroll, true); window.removeEventListener('hashchange', reset); };
  }, []);

  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={() => target.current?.scrollTo({ top: 0, behavior: 'smooth' })}
      className="mz-top-arrow glass fixed left-3.5 z-[44] w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90"
      style={{
        bottom: 'calc(max(env(safe-area-inset-bottom, 0px), 10px) + 86px)',
        opacity: show ? 1 : 0,
        transform: show ? 'translateY(0) scale(1)' : 'translateY(8px) scale(.9)',
        pointerEvents: show ? 'auto' : 'none',
        transition: 'opacity .25s ease, transform .25s cubic-bezier(.16,1,.3,1)'
      }}
    >
      <ArrowUp className="w-[18px] h-[18px]" strokeWidth={2.4} />
    </button>
  );
};
