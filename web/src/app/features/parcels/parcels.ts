import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, linkedSignal, signal, viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Icon } from '../../ui/icon';
import { alerts } from '../../core/preview-data';
import { Workspace } from '../../core/shell/workspace';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { HectaresPipe } from '../../ui/hectares';
import { searchMatcher } from '../../ui/normalize-search';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { BoundaryDraft } from './boundary';
import { BoundaryEditor } from './boundary-editor';
import { ParcelPreview } from './parcel-preview';
import { ParcelTimeline } from './parcel-timeline';

type Panel = 'list' | 'details';

@Component({
  selector: 'atar-parcels',
  imports: [Icon, NgTemplateOutlet, RouterLink, ParcelMap, ParcelTimeline, BoundaryEditor, HectaresPipe, PageToolbarContent],
  templateUrl: './parcels.html',
  styleUrl: './parcels.scss',
})
export class Parcels {
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  protected readonly parcels = inject(ParcelPreview).parcels;
  protected readonly mapReady = signal(false);
  protected readonly draft = linkedSignal<string, BoundaryDraft | null>({
    source: () => this.selected().id, computation: () => null,
  });
  protected readonly edited = computed(() => this.selected().boundary !== this.alert()?.parcel.boundary);
  protected readonly compact = signal(false);
  protected readonly panel = signal<Panel | null>(null);
  protected readonly workspace = inject(Workspace);
  protected readonly showList = this.workspace.showList;
  protected readonly showDetails = this.workspace.showDetails;
  protected readonly days = [6, 9, 12, 15, 18, 21];
  protected readonly index = linkedSignal(() => {
    const index = this.days.indexOf(Number(this.params()?.get('day')));
    return index < 0 ? this.days.length - 1 : index;
  });
  protected readonly day = computed(() => this.days[this.index()]);
  protected readonly visibleAlerts = computed(() => alerts.filter(a => a.day <= this.day()));
  protected readonly changeIds = computed(() => this.visibleAlerts().map(a => a.parcel.id));
  protected readonly query = this.workspace.search;
  protected readonly results = computed(() => {
    const matches = searchMatcher(this.query());
    return this.parcels().filter(p => matches([p.name, p.place, p.type].join(' ')));
  });
  protected readonly selected = computed(() => this.parcels().find(p => p.id === this.params()?.get('id')) ?? this.parcels()[0]);
  protected readonly alert = computed(() => this.visibleAlerts().find(a => a.parcel.id === this.selected().id));

  constructor() {
    effect(() => this.workspace.remember(this.selected(), this.day()));
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(([entry]) => {
        const compact = entry.contentRect.width < 62 * parseFloat(getComputedStyle(document.documentElement).fontSize);
        if (!compact && this.compact()) this.sheet().nativeElement.close();
        this.compact.set(compact);
      });
      observer.observe(host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected toggle(panel: Panel) {
    if (this.compact()) {
      this.panel.set(panel);
      this.sheet().nativeElement.showModal();
    } else {
      const state = panel === 'list' ? this.showList : this.showDetails;
      state.update(value => !value);
    }
  }

  protected edit() {
    if (this.sheet().nativeElement.open) this.sheet().nativeElement.close();
    this.draft.set(new BoundaryDraft(this.selected().boundary));
  }

  protected chooseVertex(index: number) {
    this.draft()?.active.update(active => active === index ? null : index);
  }

  protected confirm() {
    const result = this.draft()?.result();
    if (!result) return;
    const id = this.selected().id;
    this.parcels.update(items => items.map(item => item.id === id ? { ...item, ...result, change: undefined } : item));
    this.draft.set(null);
  }

  protected clearSearch(event: Event) {
    if (!this.query()) return;
    event.preventDefault();
    this.query.set('');
  }

  protected selectDate(index: number) {
    this.index.set(index);
    void this.router.navigate([], {
      queryParams: { day: this.days[index] }, queryParamsHandling: 'merge', replaceUrl: true,
    });
  }

  protected pick(id: string) {
    this.query.set('');
    void this.router.navigate(['/app/parcels'], { queryParams: { id }, queryParamsHandling: 'merge' });
  }
}
