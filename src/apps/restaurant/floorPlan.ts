import type { DiningTable, TableLayout, TableShape } from './server';

/**
 * A restaurant's real floor plan, in metres. (0,0) is the top-left corner of the plan.
 * Stored once per restaurant (floor_plans.plan). Each table's own spot lives on the table (dining_tables.layout).
 */
export interface FloorPlan {
  width: number;
  height: number;
  walls: Wall[];
  zones: Zone[];
  fixtures: Fixture[];
  settings: FloorSettings;
  /** How the plan was made: built automatically, from a blueprint, from an iPhone LiDAR scan, or by hand. */
  source: 'auto' | 'blueprint' | 'lidar' | 'manual';
}
export interface Wall { x1: number; y1: number; x2: number; y2: number; kind?: 'wall' | 'glass' }
export interface Zone { id: string; name: string; x: number; y: number; w: number; h: number; color: string }
export type FixtureKind = 'door' | 'bar' | 'kitchen' | 'counter' | 'host' | 'restroom' | 'stairs' | 'plant' | 'pillar';
export interface Fixture { id: string; kind: FixtureKind; x: number; y: number; w: number; h: number; rot: number; label?: string }
export interface FloorSettings {
  /** Minutes a first order may wait for a waiter before the manager is alerted. */
  alertMin: number;
  /** Waiter sections switched on for this restaurant. */
  sectionsOn: boolean;
}

export const DEFAULT_SETTINGS: FloorSettings = { alertMin: 2, sectionsOn: false };
export const ZONE_COLORS = ['#F4511E', '#254638', '#3D6FB6', '#B7791F', '#7A4FB0', '#2E8C8C'];

/** The table's size and shape follow its seats, like the real room. */
export function defaultShape(capacity: number): Pick<TableLayout, 'w' | 'h' | 'shape'> {
  if (capacity <= 2) return { w: 0.8, h: 0.8, shape: 'round' };
  if (capacity <= 4) return { w: 1.0, h: 1.0, shape: 'square' };
  if (capacity <= 6) return { w: 1.7, h: 0.95, shape: 'rect' };
  return { w: Math.round((0.62 * Math.ceil(capacity / 2) + 0.4) * 100) / 100, h: 0.95, shape: 'rect' };
}

export function isLayout(l: unknown): l is TableLayout {
  const v = l as TableLayout;
  return !!v && typeof v === 'object' && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.w) && Number.isFinite(v.h);
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Lay the tables out automatically, zone by zone, when a restaurant has no real plan yet.
 * Same zones, same tables, sensible spacing, an outer wall and an entrance.
 */
export function autoPlan(tables: Pick<DiningTable, 'id' | 'section' | 'capacity'>[]): { plan: FloorPlan; positions: Record<string, TableLayout> } {
  const pad = 0.9;      // free space around a table for chairs and walking
  const margin = 0.8;   // inside each zone
  const gap = 0.6;      // between zones
  const groups = new Map<string, typeof tables>();
  tables.forEach((t) => { const k = t.section || 'Main hall'; groups.set(k, [...(groups.get(k) || []), t]); });

  const blocks = [...groups.entries()].map(([name, ts]) => {
    const cols = Math.max(1, Math.min(5, Math.ceil(Math.sqrt(ts.length * 1.4))));
    const shapes = ts.map((t) => defaultShape(t.capacity || 4));
    const cellW = Math.max(...shapes.map((s) => s.w)) + pad * 2;
    const cellH = Math.max(...shapes.map((s) => s.h)) + pad * 2;
    const rows = Math.ceil(ts.length / cols);
    return { name, ts, shapes, cols, rows, cellW, cellH, w: cols * cellW + margin * 2, h: rows * cellH + margin * 2 + 0.5 };
  });

  // place blocks left to right, wrapping at a sensible room width
  const totalArea = blocks.reduce((s, b) => s + b.w * b.h, 0);
  const maxW = Math.max(10, Math.sqrt(totalArea) * 1.6, ...blocks.map((b) => b.w));
  const band = 2.4;      // a strip along the back wall for the kitchen (and the bar, if there is one)
  let x = 0.4, y = 0.4 + band, rowH = 0;
  const zones: Zone[] = [];
  const positions: Record<string, TableLayout> = {};
  blocks.forEach((b, i) => {
    if (x + b.w > maxW + 0.4 && x > 0.4) { x = 0.4; y += rowH + gap; rowH = 0; }
    zones.push({ id: `z${i}`, name: b.name, x: round(x), y: round(y), w: round(b.w), h: round(b.h), color: ZONE_COLORS[i % ZONE_COLORS.length] });
    b.ts.forEach((t, k) => {
      const c = k % b.cols, r = Math.floor(k / b.cols);
      const s = b.shapes[k];
      positions[t.id] = { x: round(x + margin + c * b.cellW + b.cellW / 2), y: round(y + 0.5 + margin + r * b.cellH + b.cellH / 2), w: s.w, h: s.h, rot: 0, shape: s.shape };
    });
    x += b.w + gap; rowH = Math.max(rowH, b.h);
  });
  const width = round(Math.max(...zones.map((z) => z.x + z.w), 6) + 0.4);
  const height = round(Math.max(...zones.map((z) => z.y + z.h), 4) + 1.6);
  const door = 1.4;
  const glassFrom = round(height * 0.55);
  const walls: Wall[] = ([
    { x1: 0, y1: 0, x2: width, y2: 0 },
    { x1: width, y1: 0, x2: width, y2: glassFrom },
    { x1: width, y1: glassFrom, x2: width, y2: height, kind: 'glass' as const },
    { x1: width, y1: height, x2: width / 2 + door / 2, y2: height, kind: 'glass' as const },
    { x1: width / 2 - door / 2, y1: height, x2: 0, y2: height },
    { x1: 0, y1: height, x2: 0, y2: 0 },
  ]).map((w) => ({ ...w, x1: round(w.x1), y1: round(w.y1), x2: round(w.x2), y2: round(w.y2) }));
  // the room every restaurant gets: kitchen at the back, host desk and plants at the entrance, a bar if a section is called Bar
  const kw = Math.min(4.2, Math.max(2.4, width * 0.34));
  const fixtures: Fixture[] = [
    { id: 'door', kind: 'door', x: round(width / 2), y: height, w: door, h: 0.2, rot: 0, label: 'Entrance' },
    { id: 'kitchen', kind: 'kitchen', x: round(width - kw / 2 - 0.5), y: 1.3, w: round(kw), h: 1.8, rot: 0, label: 'Kitchen' },
    { id: 'host', kind: 'host', x: round(width / 2 + door / 2 + 1.1), y: round(height - 0.7), w: 1.3, h: 0.6, rot: 0, label: 'Host' },
    { id: 'plant-l', kind: 'plant', x: round(width / 2 - door / 2 - 0.5), y: round(height - 0.5), w: 0.6, h: 0.6, rot: 0 },
    { id: 'plant-r', kind: 'plant', x: round(width / 2 + door / 2 + 0.5), y: round(height - 0.5), w: 0.6, h: 0.6, rot: 0 },
  ];
  if ([...groups.keys()].some((k) => /\bbar\b/i.test(k))) fixtures.push({ id: 'bar', kind: 'bar', x: 2.3, y: 1.3, w: 3.8, h: 0.8, rot: 0, label: 'Bar' });
  return { plan: { width, height, walls, zones, fixtures, settings: { ...DEFAULT_SETTINGS }, source: 'auto' }, positions };
}

/** Read a stored plan safely; anything missing falls back to sensible values. */
export function readPlan(raw: unknown): FloorPlan | null {
  const p = raw as Partial<FloorPlan> | null;
  if (!p || typeof p !== 'object' || !Number.isFinite(p.width) || !Number.isFinite(p.height) || (p.width as number) <= 0) return null;
  return {
    width: p.width as number, height: p.height as number,
    walls: Array.isArray(p.walls) ? p.walls : [], zones: Array.isArray(p.zones) ? p.zones : [], fixtures: Array.isArray(p.fixtures) ? p.fixtures : [],
    settings: { ...DEFAULT_SETTINGS, ...(p.settings || {}) }, source: p.source || 'manual',
  };
}

/**
 * The plan to draw right now: the restaurant's saved plan with every table on it.
 * Tables that have no spot yet (just added) wait in a row below the room, marked unplaced.
 */
export function resolveFloor(saved: unknown, tables: DiningTable[]): { plan: FloorPlan; positions: Record<string, TableLayout>; unplaced: string[]; isAuto: boolean } {
  const plan = readPlan(saved);
  if (!plan) { const a = autoPlan(tables); return { ...a, unplaced: [], isAuto: true }; }
  const positions: Record<string, TableLayout> = {};
  const unplaced: string[] = [];
  tables.forEach((t) => {
    if (isLayout(t.layout)) positions[t.id] = { ...defaultShape(t.capacity || 4), rot: 0, ...t.layout } as TableLayout;
    else unplaced.push(t.id);
  });
  let height = plan.height;
  if (unplaced.length) {
    let x = 1.2; const y = plan.height + 1.3;
    unplaced.forEach((id) => {
      const t = tables.find((tt) => tt.id === id)!; const s = defaultShape(t.capacity || 4);
      positions[id] = { x: round(x + s.w / 2), y, ...s, rot: 0 };
      x += s.w + 1.4;
    });
    height = plan.height + 2.6;
  }
  return { plan: { ...plan, height }, positions, unplaced, isAuto: false };
}

/** Where each chair sits around a table, in metres relative to the table's centre (before rotation). */
export function chairSpots(l: Pick<TableLayout, 'w' | 'h' | 'shape'>, seats: number): { x: number; y: number; a: number }[] {
  const n = Math.max(1, Math.min(seats || 4, 20));
  const off = 0.32;
  if (l.shape === 'round') {
    const r = Math.max(l.w, l.h) / 2 + off;
    return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return { x: Math.cos(a) * r, y: Math.sin(a) * r, a }; });
  }
  if (l.shape === 'booth') {
    const each = Math.ceil(n / 2);
    return Array.from({ length: n }, (_, i) => {
      const side = i < each ? -1 : 1; const k = i < each ? i : i - each; const m = i < each ? each : n - each;
      return { x: -l.w / 2 + (l.w * (k + 0.5)) / m, y: side * (l.h / 2 + off), a: side < 0 ? -Math.PI / 2 : Math.PI / 2 };
    });
  }
  // square / rect: long sides first, one at each end when the table is long and seats allow
  const ends = l.shape === 'rect' && n >= 6 ? 2 : l.shape === 'square' && n > 4 ? 2 : 0;
  const sides = n - ends;
  const top = Math.ceil(sides / 2), bottom = sides - top;
  const out: { x: number; y: number; a: number }[] = [];
  for (let i = 0; i < top; i++) out.push({ x: -l.w / 2 + (l.w * (i + 0.5)) / top, y: -(l.h / 2 + off), a: -Math.PI / 2 });
  for (let i = 0; i < bottom; i++) out.push({ x: -l.w / 2 + (l.w * (i + 0.5)) / bottom, y: l.h / 2 + off, a: Math.PI / 2 });
  if (ends >= 1) out.push({ x: -(l.w / 2 + off), y: 0, a: Math.PI });
  if (ends >= 2) out.push({ x: l.w / 2 + off, y: 0, a: 0 });
  return out;
}

export const SHAPES: TableShape[] = ['round', 'square', 'rect', 'booth'];
