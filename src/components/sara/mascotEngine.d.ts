export type SaraMood = 'idle' | 'hello' | 'thinking' | 'talking' | 'delighted' | 'waiter';
export class SaraMascot {
  constructor(canvas: HTMLCanvasElement, layerUrls: Record<string, string>, opts?: { shadow?: boolean; calm?: boolean; seed?: number });
  ready: Promise<SaraMascot>;
  play(mood: SaraMood): void;
  destroy(): void;
}
