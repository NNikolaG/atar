import type { Point } from '../../ui/parcel-map/map-data';

/** SVG putanja konture u okviru 0–100, sa severom na vrhu i istom razmerom po obe ose. */
export function sketch(points: readonly Point[]): string {
  if (!points.length) return '';
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const cos = Math.cos(cy * Math.PI / 180);
  const size = Math.max((Math.max(...xs) - Math.min(...xs)) * cos, Math.max(...ys) - Math.min(...ys)) || 1;
  return 'M' + points.map(([x, y]) => [50 + (x - cx) * cos * 80 / size, 50 - (y - cy) * 80 / size].join(' ')).join(' ') + 'Z';
}
