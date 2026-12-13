import type { StyleSpecification } from 'maplibre-gl';
import { grid, mapData, mapPoints, type MapParcel } from './map-data';

export function mapStyle(parcels: readonly MapParcel[], selected: MapParcel): StyleSpecification {
  return {
    version: 8,
    sources: {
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
        id: 'grid', source: 'grid', type: 'line',
        paint: { 'line-opacity': ['case', ['get', 'major'], 0.23, 0.085] },
      },
      { id: 'streets', type: 'raster', source: 'streets', layout: { visibility: 'none' } },
      {
        id: 'land', type: 'fill', source: 'land', filter: ['==', 'kind', 'parcel'],
        paint: { 'fill-opacity': 0.16 },
      },
      {
        id: 'change', type: 'fill', source: 'land', filter: ['==', 'kind', 'change'],
        paint: { 'fill-opacity': 0.32 },
      },
      {
        id: 'hatch', type: 'fill', source: 'land', filter: ['==', 'kind', 'change'],
        paint: { 'fill-opacity': 0.8 },
      },
      {
        id: 'rim', type: 'line', source: 'land', filter: ['==', 'kind', 'change'],
        paint: { 'line-width': 1.5 },
      },
      {
        id: 'edges', type: 'line', source: 'land', filter: ['==', 'kind', 'parcel'],
        paint: { 'line-width': 1.25 },
      },
      {
        id: 'halo', type: 'line', source: 'land', filter: ['all', ['==', 'kind', 'parcel'], ['==', 'id', selected.id]],
        paint: { 'line-width': 5, 'line-opacity': 0.85 },
      },
      {
        id: 'active', type: 'line', source: 'land', filter: ['all', ['==', 'kind', 'parcel'], ['==', 'id', selected.id]],
        paint: { 'line-width': 2.5 },
      },
      {
        id: 'pins', type: 'circle', source: 'points', maxzoom: 14,
        paint: { 'circle-radius': 5, 'circle-stroke-width': 2 },
      },
      {
        id: 'focus', type: 'circle', source: 'points', maxzoom: 14, filter: ['==', 'id', selected.id],
        paint: { 'circle-radius': 8, 'circle-stroke-width': 2 },
      },
    ],
  };
}
