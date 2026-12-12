import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, linkedSignal, signal, viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { ParcelList } from './parcel-list';
import { PanelResizer } from '../../ui/panel-resizer';
import { panelDefault, panelMaximum, panelMinimum, panelWidth } from './panel-width';
import { Icon } from '../../ui/icon';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { CollectionStatus } from '../../ui/collection-status';
import { Workspace } from '../../core/shell/workspace';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { HectaresPipe } from '../../ui/hectares';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { BoundaryDraft } from './boundary';
import { BoundaryEditor } from './boundary-editor';
import { ParcelTimeline } from './parcel-timeline';

type Panel = 'list' | 'details';

@Component({
  selector: 'atar-parcels',
  imports: [
    CollectionStatus, ParcelList, PanelResizer, Icon, NgTemplateOutlet, RouterLink, ParcelMap,
    ParcelTimeline, BoundaryEditor, HectaresPipe, PageToolbarContent,
  ],
  templateUrl: './parcels.html',
  styleUrl: './parcels.scss',
})
export class Parcels {
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  private readonly closeSheet = viewChild.required<ElementRef<HTMLButtonElement>>('closeSheet');
  protected readonly store = inject(ParcelsStore);
  protected readonly parcels = this.store.all;
  protected readonly data = this.store.parcels;
  protected readonly alerts = this.store.alerts;
  protected readonly mapReady = signal(false);
  protected readonly draft = linkedSignal<string | undefined, BoundaryDraft | null>({
    source: computed(() => this.selected()?.id), computation: () => null,
  });
  protected readonly edited = computed(() => this.store.edited(this.selected()?.id ?? ''));
  protected readonly compact = signal(false);
  protected readonly initial = panelDefault;
  protected readonly minimum = panelMinimum;
  protected readonly limit = signal(panelMaximum);
  protected readonly listWidth = panelWidth('atar-parcel-list-width', this.limit);
  protected readonly detailsWidth = panelWidth('atar-parcel-details-width', this.limit);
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
  protected readonly visibleAlerts = computed(() => this.alerts.items().filter(a => a.day <= this.day()));
  protected readonly changeIds = computed(() => this.visibleAlerts().map(a => a.parcel.id));
  protected readonly query = this.workspace.search;
  protected readonly selected = computed(() => this.store.find(this.params()?.get('id')) ?? this.parcels().at(0));
  protected readonly alert = computed(() => this.visibleAlerts().find(a => a.parcel.id === this.selected()?.id));

  constructor() {
    effect(() => {
      const current = this.selected();
      if (current) this.workspace.remember(current, this.day());
      else {
        this.mapReady.set(false);
        this.panel.set(null);
      }
    });
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(([entry]) => {
        const width = entry.contentRect.width / parseFloat(getComputedStyle(document.documentElement).fontSize);
        const compact = width < 62;
        // Mapi ostaje najmanje 26 rem i kada su oba panela otvorena.
        this.limit.set(Math.max(panelDefault, Math.min(panelMaximum, Math.floor((width - 26) / 2))));
        if (!compact && this.compact() && this.panel()) this.sheet().nativeElement.close();
        this.compact.set(compact);
      });
      observer.observe(host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected async action(value: string, id: string) {
    if (value === 'alerts') {
      await this.router.navigate(['/app/alerts'], { queryParams: { parcel: id } });
      return;
    }
    if (this.selected()?.id !== id) {
      await this.router.navigate([], { queryParams: { id }, queryParamsHandling: 'merge' });
    }
    if (this.compact()) {
      this.panel.set('details');
      this.closeSheet().nativeElement.focus();
    } else {
      this.showDetails.set(true);
    }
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
    const current = this.selected();
    if (current) this.draft.set(new BoundaryDraft(current.boundary));
  }

  protected chooseVertex(index: number) {
    this.draft()?.active.update(active => active === index ? null : index);
  }

  protected confirm() {
    const result = this.draft()?.result();
    if (!result) return;
    const id = this.selected()?.id;
    if (id) this.store.editBoundary(id, result);
    this.draft.set(null);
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
