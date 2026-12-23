export type SaraMood = 'idle' | 'hello' | 'thinking' | 'talking' | 'delighted' | 'waiter';
export class SaraMascot {
  constructor(canvas: HTMLCanvasElement, layerUrls: Record<string, string>, opts?: { shadow?: boolean; calm?: boolean; seed?: number });
  ready: Promise<SaraMascot>;
  play(mood: SaraMood): void;
  /** A tap, from -1 (her left edge on screen) to 1 (right edge). */
  poke(side?: number): void;
  destroy(): void;
}
