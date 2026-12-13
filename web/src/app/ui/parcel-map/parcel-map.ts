import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal, untracked, viewChild,
} from '@angular/core';
import type { GeoJSONSource, Map as LibreMap } from 'maplibre-gl';

import { ChangeControl } from './change-control';
import { Tooltip } from '../tooltip/tooltip';
import { bounds, grid, mapData, mapPoints, scaleStep, type MapParcel, type Point } from './map-data';
import { mapStyle } from './map-style';
import { Icon } from '../icon';

@Component({
  selector: 'noro-parcel-map',
  imports: [Icon, ChangeControl, Tooltip],
  templateUrl: './parcel-map.html',
  styleUrl: './parcel-map.scss',
})
export class ParcelMap {
  readonly parcels = input.required<readonly MapParcel[]>();
  readonly selected = input.required<MapParcel>();
  protected readonly hasChanges = computed(() => this.parcels().some(parcel => parcel.change));
  readonly changeSummary = input<string>();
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
  private readonly layers = viewChild<ElementRef<HTMLDetailsElement>>('layers');
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');
  private readonly destroyRef = inject(DestroyRef);
  private map?: LibreMap;
  private rem = 16;
  private framing: 'all' | 'selected' | 'manual' = 'selected';
  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  protected readonly boundaries = signal(true);
  protected readonly changes = signal(true);
  protected readonly streets = signal(false);
  protected readonly offline = signal(false);
  protected readonly scale = signal({ width: 0, text: '' });
  protected readonly labels = computed(() => {
    this.revision();
    const map = this.map;
    if (!map || !this.ready() || !this.boundaries() || map.getZoom() >= 14 || this.draft()) return [];
    const selected = this.selected();
    const labels: { id: string; name: string; x: number; y: number }[] = [];
    const { clientWidth: width, clientHeight: height } = map.getContainer();
    const rem = this.rem;
    // Izbor ima prednost, pa se susedni nazivi koji bi ga prekrili izostavljaju.
    for (const parcel of [selected, ...this.parcels()]) {
      const name = parcel.name ?? parcel.place;
      if (!name) continue;
      const { x, y } = map.project(parcel.center);
      if (x < 0 || y < 0 || x > width || y > height - 3 * rem) continue;
      const left = Math.min(width - 4 * rem, Math.max(4 * rem, x));
      if ((left < 11 * rem && y < 3 * rem) || (left > width - 9 * rem && y < 12 * rem)) continue;
      if (y > height - 8 * rem && Math.abs(left - width / 2) < 11 * rem && this.changeSummary()) continue;
      if (labels.some(label => Math.abs(label.x - left) < 8 * rem && Math.abs(label.y - y) < 2 * rem)) continue;
      labels.push({ id: parcel.id, name, x: left, y });
      if (labels.length === 30) break;
    }
    return labels;
  });

  constructor() {
    afterNextRender(() => void this.initialize());
    const selectedId = computed(() => this.selected().id);
    effect(() => {
      const map = this.map;
      if (!this.ready() || !map) return;
      const selected = this.selected();
      void map.getSource<GeoJSONSource>('land')?.setData(mapData(this.parcels()));
      void map.getSource<GeoJSONSource>('points')?.setData(mapPoints(this.parcels()));
      for (const id of ['active', 'halo']) {
        map.setFilter(id, ['all', ['==', 'kind', 'parcel'], ['==', 'id', selected.id]]);
      }
      map.setFilter('focus', ['==', 'id', selected.id]);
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
      for (const id of ['land', 'edges', 'halo', 'active', 'pins', 'focus']) this.visible(id, this.boundaries());
      for (const id of ['change', 'hatch', 'rim']) this.visible(id, this.changes());
      this.visible('streets', this.streets());
      this.visible('grid', !this.streets());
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
      this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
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
      map.on('mousedown', () => this.closeLayers());
      map.on('touchstart', () => this.closeLayers());
      map.on('movestart', event => {
        if (event.originalEvent) this.framing = 'manual';
      });
      map.on('resize', () => {
        if (this.ready() && this.framing !== 'manual') this.fit(this.framing === 'all');
      });
      map.on('moveend', () => this.updateGrid(map));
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
        const hit = map.queryRenderedFeatures(event.point, { layers: ['focus', 'pins', 'land', 'change'] })[0];
        if (!hit) return;
        const id = hit.properties['id'];
        if (id === this.selected().id) this.fit(false);
        this.picked.emit(id);
      });
      map.once('load', () => {
        this.colors();
        this.updateGrid(map);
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
      const length = scaleStep(distance);
      this.scale.set({
        width: 80 * length / distance,
        text: length >= 1000 ? length / 1000 + ' km' : length + ' m',
      });
    }
  }

  private updateGrid(map: LibreMap) {
    const { lng, lat } = map.getCenter();
    const distance = map.unproject([0, 0]).distanceTo(map.unproject([100, 0]));
    if (!(distance > 0)) return;
    const spacing = scaleStep(Math.max(1, distance));
    // Isti presek mreže ostaje na mestu pri pomeranju za manje od pet polja.
    const dy = spacing * 5 / 111_320;
    const dx = dy / Math.cos(Math.round(lat) * Math.PI / 180);
    const origin: Point = [Math.round(lng / dx) * dx, Math.round(lat / dy) * dy];
    void map.getSource<GeoJSONSource>('grid')?.setData(grid(origin, spacing));
  }

  private colors() {
    const container = this.container().nativeElement;
    const map = this.map;
    if (!map) return;
    for (const [layer, property, token] of [
      ['halo', 'line-color', 'surface'], ['rim', 'line-color', 'warning'],
      ['focus', 'circle-color', 'action'], ['focus', 'circle-stroke-color', 'surface'],
      ['base', 'background-color', 'canvas'], ['grid', 'line-color', 'outline'],
      ['land', 'fill-color', 'action'], ['edges', 'line-color', 'action'],
      ['active', 'line-color', 'action'], ['change', 'fill-color', 'warning'],
      ['pins', 'circle-color', 'action'], ['pins', 'circle-stroke-color', 'surface'],
    ] as const) {
      container.style.color = 'var(--noro-' + token + ')';
      map.setPaintProperty(layer, property, getComputedStyle(container).color);
    }
    const tile = document.createElement('canvas');
    tile.width = tile.height = 16;
    const context = tile.getContext('2d');
    if (context) {
      container.style.color = 'var(--noro-warning)';
      context.strokeStyle = getComputedStyle(container).color;
      context.lineWidth = 3;
      for (const offset of [0, 16, 32]) {
        context.moveTo(0, offset);
        context.lineTo(16, offset - 16);
      }
      context.stroke();
      const image = context.getImageData(0, 0, 16, 16);
      if (map.hasImage('stripes')) map.updateImage('stripes', image);
      else map.addImage('stripes', image, { pixelRatio: 2 });
      map.setPaintProperty('hatch', 'fill-pattern', 'stripes');
    }
    container.style.removeProperty('color');
    const scheme = getComputedStyle(container).colorScheme;
    const dark = scheme === 'dark' || (scheme === 'light dark' && matchMedia('(prefers-color-scheme: dark)').matches);
    map.setPaintProperty('streets', 'raster-brightness-max', dark ? 0.55 : 1);
    map.setPaintProperty('streets', 'raster-saturation', dark ? -0.5 : 0);
  }

  protected pickLabel(id: string) {
    this.closeLayers();
    this.map?.getCanvas().focus({ preventScroll: true });
    if (id === this.selected().id) this.fit(false);
    this.picked.emit(id);
  }

  protected inspectChange() {
    const boundary = this.parcels().find(parcel => parcel.id === this.selected().id)?.change;
    if (!boundary) return;
    this.closeLayers();
    this.changes.set(true);
    this.framing = 'manual';
    this.frame([{ boundary }]);
  }

  protected fit(all: boolean) {
    this.framing = all ? 'all' : 'selected';
    this.frame(all ? this.parcels() : [this.selected()]);
  }

  private frame(shapes: readonly Pick<MapParcel, 'boundary'>[]) {
    const { clientWidth: width, clientHeight: height } = this.container().nativeElement;
    if (!width || !height) return;
    const side = Math.min(76, Math.round(width * 0.21));
    const top = Math.min(76, Math.round(height * 0.25));
    // Ostavimo prostor za komandu promene i kada se pojavi tek posle promene datuma.
    const clearance = (width < 35 * this.rem ? 6 : 4.5) * this.rem;
    const bottom = Math.max(top, Math.min(Math.round(height * 0.36), clearance));
    const padding = { left: side, right: side, top, bottom };
    this.map?.fitBounds(bounds(shapes), { padding, duration: 0 });
  }

  protected zoom(step: number) {
    const map = this.map;
    this.framing = 'manual';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (map) map.zoomTo(map.getZoom() + step, { duration: reduced ? 0 : 150 });
  }

  private closeLayers() {
    const layers = this.layers()?.nativeElement;
    if (layers?.open) layers.open = false;
  }

  protected toggleStreets() {
    this.offline.set(false);
    this.streets.update(on => !on);
  }
}
