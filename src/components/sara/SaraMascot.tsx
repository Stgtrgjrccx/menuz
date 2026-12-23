import React, { useEffect, useRef } from 'react';
import { SaraMascot as Engine, type SaraMood } from './mascotEngine';
import body from '../../assets/sara/body.webp';
import eyeL from '../../assets/sara/eye-L.webp';
import eyeR from '../../assets/sara/eye-R.webp';
import lashL from '../../assets/sara/lash-L.webp';
import lashR from '../../assets/sara/lash-R.webp';
import pupilL from '../../assets/sara/pupil-L.webp';
import pupilR from '../../assets/sara/pupil-R.webp';

const LAYERS = { body, eyeL, eyeR, lashL, lashR, pupilL, pupilR };
export type { SaraMood };

/** Sara herself. Decorative: whatever she expresses is always in the text as well. Change moodKey to replay a mood. */
export const SaraMascot: React.FC<{ mood: SaraMood; moodKey?: number; size: number | string }> = ({ mood, moodKey = 0, size }) => {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef(mood);
  latest.current = mood;

  useEffect(() => {
    // A fresh canvas each time: a canvas whose graphics context was released cannot be drawn on again.
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    host.current!.append(canvas);
    const sara = new Engine(canvas, LAYERS, { seed: 23 });
    engine.current = sara;
    sara.ready.then(() => sara.play(latest.current), () => canvas.remove());
    return () => {
      engine.current = null;
      sara.destroy();
      canvas.remove();
    };
  }, []);

  useEffect(() => { engine.current?.play(mood); }, [mood, moodKey]);

  const poke = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    engine.current?.poke(((e.clientX - r.left) / r.width) * 2 - 1);
  };
  return (
    <div ref={host} aria-hidden="true" style={{ position: 'relative', width: size, height: size }}>
      {/* Just her body, not the empty corners. Keeping the focus means the phone keyboard stays up. */}
      <span className="sara-touch" onPointerDown={poke} onMouseDown={(e) => e.preventDefault()} />
    </div>
  );
};
