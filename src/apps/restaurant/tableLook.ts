import type { DiningTable, TableShape, TableSize } from './server';

/** Small up to 4 seats, Medium 5 to 6, Large 7 and more, unless the owner chose a size. */
export const autoSize = (seats: number): TableSize => (seats <= 4 ? 'Small' : seats <= 6 ? 'Medium' : 'Large');

const lay = (t: Pick<DiningTable, 'layout'>) => ((t.layout || {}) as { shape?: TableShape; size?: TableSize });
export const sizeOf = (t: Pick<DiningTable, 'layout' | 'capacity'>): TableSize => lay(t).size || autoSize(t.capacity);
export const shapeOf = (t: Pick<DiningTable, 'layout'>): TableShape => lay(t).shape || 'square';

export const SHAPES: { key: TableShape; label: string }[] = [
  { key: 'square', label: 'Square' }, { key: 'round', label: 'Round' }, { key: 'rect', label: 'Long' }, { key: 'booth', label: 'Booth' },
];
export const SIZES: { key: 'auto' | TableSize; label: string }[] = [
  { key: 'auto', label: 'Auto' }, { key: 'Small', label: 'Small' }, { key: 'Medium', label: 'Medium' }, { key: 'Large', label: 'Large' },
];

/** The first name of a guest ("Priya Sharma" -> "Priya"). */
export const firstName = (full?: string | null) => (full || '').trim().split(/[\s,;]+/)[0] || '';
