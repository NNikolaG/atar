import type { StyleSpecification } from 'maplibre-gl';
import { grid, mapData, mapPoints, type MapParcel } from './map-data';

export function mapStyle(parcels: readonly MapParcel[], selected: MapParcel): StyleSpecification {
  return {
    version: 8,
    sources: {
      overview: { type: 'geojson', data: grid(selected.center, 2000) },
      grid: { type: 'geojson', data: grid(selected.center) },
      land: { type: 'geojson', data: mapData(parcels) },
      points: { type: 'geojson', data: mapPoints(parcels) },
      streets: {
        type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      },
    },
    layers: [
      { id: 'base', type: 'background' },
      {
        id: 'grid', source: 'grid', type: 'line', minzoom: 12,
        paint: { 'line-opacity': ['case', ['get', 'major'], 0.35, 0.13] },
      },
      {
        id: 'overview', source: 'overview', type: 'line', maxzoom: 12,
        paint: { 'line-opacity': ['case', ['get', 'major'], 0.35, 0.13] },
      },
      { id: 'streets', type: 'raster', source: 'streets', layout: { visibility: 'none' } },
      {
        id: 'land', type: 'fill', source: 'land', filter: ['==', 'kind', 'parcel'],
        paint: { 'fill-opacity': 0.16 },
      },
      {
        id: 'edges', type: 'line', source: 'land', filter: ['==', 'kind', 'parcel'],
        paint: { 'line-width': 1.5 },
      },
      {
        id: 'active', type: 'line', source: 'land',
        filter: ['all', ['==', 'kind', 'parcel'], ['==', 'id', selected.id]],
        paint: { 'line-width': 3 },
      },
      {
        id: 'change', type: 'fill', source: 'land', filter: ['==', 'kind', 'change'],
        paint: { 'fill-opacity': 0.82 },
      },
      {
        id: 'pins', type: 'circle', source: 'points', maxzoom: 14,
        paint: { 'circle-radius': 7, 'circle-stroke-width': 2 },
      },
    ],
  };
}
