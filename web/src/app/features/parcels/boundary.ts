import { computed, signal } from '@angular/core';
import type { Point } from '../../ui/parcel-map/map-data';

function turn(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function intersects(a: Point, b: Point, c: Point, d: Point) {
  for (const axis of [0, 1]) {
    if (Math.max(a[axis], b[axis]) < Math.min(c[axis], d[axis]) ||
        Math.max(c[axis], d[axis]) < Math.min(a[axis], b[axis])) return false;
  }
  return turn(a, b, c) * turn(a, b, d) <= 0 && turn(c, d, a) * turn(c, d, b) <= 0;
}

export function geometry(points: Point[]) {
  const n = points.length;
  if (n < 3) return null;
  let twiceArea = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    if (!Number.isFinite(a[0]) || !Number.isFinite(a[1]) || Math.abs(a[0]) > 180 || Math.abs(a[1]) > 85) return null;
    if (a[0] === b[0] && a[1] === b[1]) return null;
    twiceArea += turn(points[0], a, b);
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (intersects(a, b, points[j], points[(j + 1) % n])) return null;
    }
  }

  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const center: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const cos = Math.cos(center[1] * Math.PI / 180);
  const hectares = Math.abs(twiceArea) * 111_320 ** 2 * cos / 20_000;
  if (!Number.isFinite(hectares) || hectares < 0.0001) return null;
  const size = Math.max((Math.max(...xs) - Math.min(...xs)) * cos, Math.max(...ys) - Math.min(...ys));
  const outline = points.map(([x, y]) =>
    [50 + (x - center[0]) * cos * 80 / size, 50 - (y - center[1]) * 80 / size].join(' ')
  );
  const boundary = [...points, points[0]];
  if (twiceArea < 0) boundary.reverse();
  return {
    boundary, center, outline: 'M' + outline.join(' ') + 'Z',
    area: hectares,
  };
}

export class BoundaryDraft {
  private readonly history = signal<Point[][]>([]);
  readonly points = signal<Point[]>([]);
  readonly active = signal<number | null>(null);
  readonly result = computed(() => geometry(this.points()));
  readonly canUndo = computed(() => this.history().length > 0);

  constructor(boundary: Point[]) {
    this.points.set(boundary.slice(0, -1));
  }

  place(point: Point) {
    const points = [...this.points()];
    const index = this.active();
    if (index === null) points.push(point);
    else points[index] = point;
    this.replace(points);
  }

  replace(points: Point[]) {
    this.history.update(items => [...items, this.points()]);
    this.points.set(points);
    this.active.set(null);
  }

  remove() {
    this.replace(this.points().filter((_, index) => index !== this.active()));
  }

  undo() {
    const last = this.history().at(-1);
    if (!last) return;
    this.points.set(last);
    this.history.update(items => items.slice(0, -1));
    this.active.set(null);
  }
}
