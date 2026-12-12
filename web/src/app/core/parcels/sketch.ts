import type { MultiPolygon } from 'geojson';

import type { Point } from '../../ui/parcel-map/map-data';

/** Spoljni prstenovi svih delova (zatvoreni), [dužina, širina]. Rupe se u skicama ne crtaju. */
export function outerRings(shape: MultiPolygon): Point[][] {
  return shape.coordinates.map(([outer = []]) => outer.map(([x, y]): Point => [x, y]));
}

/** Projekcija u okvir 0–100 sa severom na vrhu i istom razmerom po obe ose; svi prstenovi dele isti okvir. */
export function frame(rings: readonly (readonly Point[])[], fill = 80) {
  const points = rings.flat();
  if (!points.length) return null;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const cos = Math.cos(cy * Math.PI / 180);
  const size = Math.max((Math.max(...xs) - Math.min(...xs)) * cos, Math.max(...ys) - Math.min(...ys)) || 1;
  /** SVG putanja: po jedan zatvoren podput za svaki prsten. */
  return (parts: readonly (readonly Point[])[]) => parts.filter(ring => ring.length)
    .map(ring => 'M' + ring.map(([x, y]) => [50 + (x - cx) * cos * fill / size, 50 - (y - cy) * fill / size].join(' ')).join(' ') + 'Z')
    .join('');
}

/** SVG putanja konture u okviru 0–100. */
export function sketch(points: readonly Point[]): string {
  return frame([points])?.([points]) ?? '';
}

/** SVG putanja svih delova granice u okviru 0–100. */
export function sketchShape(shape: MultiPolygon): string {
  const rings = outerRings(shape).map(ring => ring.slice(0, -1));
  return frame(rings)?.(rings) ?? '';
}
