import React, { lazy, Suspense } from 'react';

/**
 * Load a heavy pop-up only when it is first needed, so the menu itself loads fast on slow phones.
 * - Pop-ups that have an `isOpen` prop wait until they are opened once, then stay mounted (so their
 *   close animation still plays).
 * - Pop-ups that the page only renders while open load as soon as they are rendered.
 * Call `.preload()` to fetch the code quietly in the background (e.g. when the phone is idle).
 */
export function lazyModal<M extends Record<string, any>, K extends keyof M & string>(
  loader: () => Promise<M>,
  name: K
) {
  type P = React.ComponentProps<M[K]>;
  const Inner = lazy(() => loader().then((m) => ({ default: m[name] as React.ComponentType<any> })));
  const Wrapped = (props: P) => {
    const hasOpenFlag = 'isOpen' in (props as object);
    const isOpen = !!(props as any).isOpen;
    const [everOpen, setEverOpen] = React.useState(isOpen);
    React.useEffect(() => { if (isOpen) setEverOpen(true); }, [isOpen]);
    if (hasOpenFlag && !everOpen && !isOpen) return null;
    return (
      <Suspense fallback={null}>
        <Inner {...(props as any)} />
      </Suspense>
    );
  };
  Wrapped.preload = () => { void loader(); };
  return Wrapped;
}

/** Run `fn` when the phone is idle (or after a short delay where that is not supported). */
export function whenIdle(fn: () => void, timeout = 3000) {
  const w = window as any;
  if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(fn, { timeout });
  else setTimeout(fn, 1500);
}
