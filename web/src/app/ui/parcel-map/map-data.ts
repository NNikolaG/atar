import type { FeatureCollection, LineString, Point as GeoPoint, Polygon } from 'geojson';

export type Point = [number, number];

export interface MapParcel {
  id: string;
  outline: string;
  place: string | null;
  center: Point;
  boundary: Point[];
  change?: Point[];
}

export function mapData(parcels: readonly MapParcel[]): FeatureCollection<Polygon> {
  return {
    type: 'FeatureCollection',
    features: parcels.flatMap(parcel => {
      const feature = (ring: Point[], kind: string) => ({
        type: 'Feature' as const,
        properties: { id: parcel.id, kind },
        geometry: { type: 'Polygon' as const, coordinates: [ring] },
      });
      const shapes = [feature(parcel.boundary, 'parcel')];
      if (parcel.change) shapes.push(feature(parcel.change, 'change'));
      return shapes;
    }),
  };
}

export function bounds(parcels: readonly MapParcel[]): [Point, Point] {
  const vertices = parcels.flatMap(parcel => parcel.boundary);
  const xs = vertices.map(([x]) => x);
  const ys = vertices.map(([, y]) => y);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}

// Lokalna mreža sa približnim razmakom u metrima oko izabrane parcele.
export function grid([lon, lat]: Point, spacing = 50): FeatureCollection<LineString> {
  const dy = spacing / 111_320;
  const dx = dy / Math.cos(lat * Math.PI / 180);
  const point = (x: number, y: number) => [lon + x * dx, lat + y * dy];
  const line = (i: number, start: number[], end: number[]) => ({
    type: 'Feature' as const,
    properties: { major: i % 5 === 0 },
    geometry: { type: 'LineString' as const, coordinates: [start, end] },
  });
  const features = [];
  for (let i = -40; i <= 40; i++) {
    features.push(line(i, point(i, -40), point(i, 40)), line(i, point(-40, i), point(40, i)));
  }
  return { type: 'FeatureCollection', features };
}

export function mapPoints(parcels: readonly MapParcel[]): FeatureCollection<GeoPoint> {
  return {
    type: 'FeatureCollection',
    features: parcels.map(p => ({
      type: 'Feature', properties: { id: p.id }, geometry: { type: 'Point', coordinates: p.center },
    })),
  };
}
