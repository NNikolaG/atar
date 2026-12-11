import { bounds, grid, mapData, type MapParcel } from './map-data';

const parcel: MapParcel = {
  id: 'field', place: 'Polje', outline: '', center: [19, 42],
  boundary: [[18, 41], [20, 41], [19, 43], [18, 41]],
};

describe('Parcel map', () => {
  it('fits every boundary without modifying the input', () => {
    expect(bounds([parcel, { ...parcel, boundary: [[16, 44], [21, 40]] }])).toEqual([[16, 40], [21, 44]]);
    expect(parcel.boundary[0]).toEqual([18, 41]);
  });

  it('keeps the change linked to its parcel and omits missing changes', () => {
    const { features } = mapData([parcel, { ...parcel, id: 'forest', change: parcel.boundary }]);
    expect(features.map(f => f.properties)).toEqual([
      { id: 'field', kind: 'parcel' }, { id: 'forest', kind: 'parcel' }, { id: 'forest', kind: 'change' },
    ]);
  });

  it('uses a coarser grid for the overview', () => {
    const span = (meters: number) => {
      const [start, end] = grid(parcel.center, meters).features[0].geometry.coordinates;
      return end[1] - start[1];
    };
    expect(span(2000) / span(50)).toBeCloseTo(40);
  });
});
