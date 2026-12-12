import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal, untracked, viewChild,
} from '@angular/core';
import type { GeoJSONSource, Map as LibreMap } from 'maplibre-gl';

import { Tooltip } from '../tooltip/tooltip';
import { bounds, grid, mapData, mapPoints, type MapParcel, type Point } from './map-data';
import { mapStyle } from './map-style';

@Component({
  selector: 'noro-parcel-map',
  imports: [Tooltip],
  templateUrl: './parcel-map.html',
  styleUrl: './parcel-map.scss',
})
export class ParcelMap {
  readonly parcels = input.required<readonly MapParcel[]>();
  readonly selected = input.required<MapParcel>();
  readonly changeIds = input<readonly string[] | null>(null);
  readonly draft = input<Point[] | null>(null);
  readonly activeVertex = input<number | null>(null);
  readonly placed = output<Point>();
  readonly vertex = output<number>();
  readonly available = output<void>();
  private readonly revision = signal(0);
  protected readonly handles = computed(() => {
    this.revision();
    const map = this.map;
    return map && this.ready() ? this.draft()?.map(point => map.project(point)) ?? [] : [];
  });
  protected readonly path = computed(() => this.handles().map(p => p.x + ',' + p.y).join(' '));
  readonly picked = output<string>();
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');
  private readonly destroyRef = inject(DestroyRef);
  private map?: LibreMap;
  private framing: 'all' | 'selected' | 'manual' = 'selected';
  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  protected readonly boundaries = signal(true);
  protected readonly changes = signal(true);
  protected readonly streets = signal(false);
  protected readonly offline = signal(false);
  protected readonly scale = signal({ width: 0, text: '' });
  protected readonly labels = signal<{ name: string; x: number; y: number }[]>([]);

  constructor() {
    afterNextRender(() => void this.initialize());
    const selectedId = computed(() => this.selected().id);
    effect(() => {
      const map = this.map;
      if (!this.ready() || !map) return;
      const selected = this.selected();
      void map.getSource<GeoJSONSource>('land')?.setData(mapData(this.parcels()));
      void map.getSource<GeoJSONSource>('points')?.setData(mapPoints(this.parcels()));
      map.setFilter('active', ['all', ['==', 'kind', 'parcel'], ['==', 'id', selected.id]]);
      void map.getSource<GeoJSONSource>('grid')?.setData(grid(selected.center));
    });
    effect(() => {
      if (!this.ready()) return;
      selectedId();
      // fitBounds sinhrono emituje move. Oznake mesta ne smeju ponovo da centriraju mapu.
      untracked(() => this.fit(false));
    });
    effect(() => {
      const map = this.map;
      if (!this.ready() || !map) return;
      map.getCanvas().style.cursor = this.draft() ? 'crosshair' : '';
      map.setFilter('change', ['all', ['==', 'kind', 'change'], ['in', 'id', ...(this.changeIds() ?? [])]]);
      for (const id of ['land', 'edges', 'active', 'pins']) this.visible(id, this.boundaries());
      this.visible('change', this.changes());
      this.visible('streets', this.streets());
      this.visible('grid', !this.streets());
      this.visible('overview', !this.streets());
    });
  }

  private visible(layer: string, show: boolean) {
    this.map?.setLayoutProperty(layer, 'visibility', show ? 'visible' : 'none');
  }

  private async initialize() {
    if (typeof WebGL2RenderingContext === 'undefined') {
      this.failed.set(true);
      return;
    }
    try {
      const { Map, setWorkerUrl } = await import('maplibre-gl');
      if (this.destroyRef.destroyed) return;
      const container = this.container().nativeElement;
      setWorkerUrl(new URL('maplibre/maplibre-gl-worker.mjs', document.baseURI).href);
      const map = this.map = new Map({
        container, style: mapStyle(this.parcels(), this.selected()),
        center: this.selected().center, zoom: 15, minZoom: 6, maxZoom: 19,
        attributionControl: false, dragRotate: false, pitchWithRotate: false,
        locale: { 'Map.Title': 'Mapa parcela' },
      });
      this.destroyRef.onDestroy(() => map.remove());
      map.on('error', () => {
        if (this.streets()) {
          this.streets.set(false);
          this.offline.set(true);
        } else if (!this.ready()) this.failed.set(true);
      });
      map.on('movestart', event => {
        if (event.originalEvent) this.framing = 'manual';
      });
      map.on('resize', () => {
        if (this.ready() && this.framing !== 'manual') this.fit(this.framing === 'all');
      });
      map.on('move', () => this.updateView(map));
      const enter = (event: KeyboardEvent) => {
        if (event.key !== 'Enter' || !this.draft()) return;
        event.preventDefault();
        const { lng, lat } = map.getCenter();
        this.placed.emit([lng, lat]);
      };
      const canvas = map.getCanvas();
      canvas.addEventListener('keydown', enter);
      this.destroyRef.onDestroy(() => canvas.removeEventListener('keydown', enter));
      map.on('click', event => {
        if (!this.ready()) return;
        if (this.draft()) {
          this.placed.emit([event.lngLat.lng, event.lngLat.lat]);
          return;
        }
        const hit = map.queryRenderedFeatures(event.point, { layers: ['pins', 'land', 'change'] })[0];
        if (!hit) return;
        const id = hit.properties['id'];
        if (id === this.selected().id) this.fit(false);
        this.picked.emit(id);
      });
      map.once('load', () => {
        this.colors();
        this.ready.set(true);
        this.available.emit();
        this.updateView(map);
        const observer = new MutationObserver(() => this.colors());
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        const scheme = matchMedia('(prefers-color-scheme: dark)');
        const refresh = () => this.colors();
        scheme.addEventListener('change', refresh);
        this.destroyRef.onDestroy(() => {
          observer.disconnect();
          scheme.removeEventListener('change', refresh);
        });
      });
    } catch {
      this.failed.set(true);
    }
  }

  private updateView(map: LibreMap) {
    this.revision.update(value => value + 1);
    const distance = map.unproject([0, 0]).distanceTo(map.unproject([80, 0]));
    if (distance > 0) {
      const base = 10 ** Math.floor(Math.log10(distance));
      const length = base * (distance >= 5 * base ? 5 : distance >= 2 * base ? 2 : 1);
      this.scale.set({
        width: 80 * length / distance,
        text: length >= 1000 ? length / 1000 + ' km' : length + ' m',
      });
    }
    if (map.getZoom() >= 12) {
      if (this.labels().length) this.labels.set([]);
      return;
    }
    const places = new Map(this.parcels().flatMap(p => p.place ? [[p.place, p.center] as const] : []));
    this.labels.set(Array.from(places, ([name, center]) => {
      const { x, y } = map.project(center);
      return { name, x, y };
    }));
  }

  private colors() {
    const container = this.container().nativeElement;
    const map = this.map;
    if (!map) return;
    for (const [layer, property, token] of [
      ['overview', 'line-color', 'outline'],
      ['base', 'background-color', 'canvas'], ['grid', 'line-color', 'outline'],
      ['land', 'fill-color', 'action'], ['edges', 'line-color', 'action'],
      ['active', 'line-color', 'action'], ['change', 'fill-color', 'warning'],
      ['pins', 'circle-color', 'action'], ['pins', 'circle-stroke-color', 'surface'],
    ] as const) {
      container.style.color = 'var(--noro-' + token + ')';
      map.setPaintProperty(layer, property, getComputedStyle(container).color);
    }
    container.style.removeProperty('color');
    const scheme = getComputedStyle(container).colorScheme;
    const dark = scheme === 'dark' || (scheme === 'light dark' && matchMedia('(prefers-color-scheme: dark)').matches);
    map.setPaintProperty('streets', 'raster-brightness-max', dark ? 0.55 : 1);
    map.setPaintProperty('streets', 'raster-saturation', dark ? -0.5 : 0);
  }

  protected fit(all: boolean) {
    const container = this.container().nativeElement;
    this.framing = all ? 'all' : 'selected';
    const padding = Math.min(76, Math.round(Math.min(container.clientWidth, container.clientHeight) * 0.21));
    this.map?.fitBounds(bounds(all ? this.parcels() : [this.selected()]), { padding, duration: 0 });
  }

  protected zoom(step: number) {
    const map = this.map;
    this.framing = 'manual';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (map) map.zoomTo(map.getZoom() + step, { duration: reduced ? 0 : 150 });
  }

  protected toggleStreets() {
    this.offline.set(false);
    this.streets.update(on => !on);
  }
}
