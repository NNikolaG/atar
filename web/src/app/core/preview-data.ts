import type { Point } from '../ui/parcel-map/map-data';
import type { Parcel, ParcelAlert } from './parcels/parcel';

// Probne parcele i upozorenja dok ugovor nema /parcels i /alerts. Kad ekrani pređu na
// ParcelsStore i ParcelsApi, čita ih samo ParcelsApi.

function parcel(id: string, name: string, type: string, area: number, place: string,
                center: Point, vertices: Point[], change?: Point[]): Parcel {
  // Skala probne skice u metrima po jedinici, prema površini u hektarima.
  const doubleArea = vertices.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = vertices[(i + 1) % vertices.length];
    return sum + x * nextY - y * nextX;
  }, 0);
  const scale = Math.sqrt(area * 20_000 / Math.abs(doubleArea));
  const longitudeScale = 111_320 * Math.cos(center[1] * Math.PI / 180);
  const project = (points: Point[]) => [...points, points[0]].map(([x, y]): Point => [
    center[0] + (x - 50) * scale / longitudeScale,
    center[1] + (50 - y) * scale / 111_320,
  ]).reverse();

  return {
    id, name, type, area, place, center,
    outline: 'M' + vertices.map(point => point.join(' ')).join(' ') + 'Z',
    boundary: project(vertices),
    change: change && project(change),
  };
}

export const parcels: readonly Parcel[] = [
  parcel('meadow', 'Gornja livada', 'Livada', 4.8, 'Kolašin', [19.517, 42.837],
    [[28,28], [71,14], [88,42], [73,78], [35,86], [12,58]],
    [[63,40], [74,36], [78,44], [66,48]]),
  parcel('forest', 'Crni bor', 'Šuma', 12.6, 'Kolašin', [19.523, 42.839],
    [[17,20], [76,12], [85,37], [63,52], [73,78], [42,90], [15,64]],
    [[36,22], [48,20], [49,27], [37,29]]),
  parcel('orchard', 'Stari voćnjak', 'Voćnjak', 1.3, 'Mojkovac', [19.577, 42.955],
    [[30,10], [86,37], [61,88], [10,62]]),
  parcel('field', 'Polje uz Taru', 'Njiva', 3.2, 'Mojkovac', [19.581, 42.954],
    [[10,48], [68,10], [90,44], [36,89]]),
];

export const alerts: readonly ParcelAlert[] = [
  { id: 'north', parcel: parcels[1], title: 'Moguća seča', day: 21, area: 0.24, location: 'Severni obod' },
  { id: 'east', parcel: parcels[0], title: 'Promena vegetacije', day: 18, area: 0.12, location: 'Istočna padina' },
];
