import { afterNextRender, Component, computed, ElementRef, inject, viewChildren } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AlertPreview } from './alert-preview';
import { Tooltip } from '../../ui/tooltip/tooltip';
import { Select } from '../../ui/select/select';
import { Icon } from '../../ui/icon';
import { alerts, parcels } from '../../core/preview-data';
import { Workspace } from '../../core/shell/workspace';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { HectaresPipe } from '../../ui/hectares';

@Component({
  selector: 'atar-alerts',
  imports: [AlertPreview, Tooltip, Select, Icon, RouterLink, HectaresPipe, PageToolbarContent],
  template: `
    <ng-template atarPageToolbar>
      <h1>Upozorenja</h1>
      <atar-select class="compact" label="Parcela" [options]="options"
        [value]="parcel()?.id ?? 'all'" (valueChange)="filterBy($event)" />
    </ng-template>
    <ul>
      @for (item of items(); track item.id) {
        @let open = preview() === item.id;
        <li (keydown.escape)="preview.set(null)">
          <a #row class="atar-list-item" [state]="{sourceAlert: item.id}" routerLink="/app/parcels" [queryParams]="{id: item.parcel.id, day: item.day}">
            <atar-icon name="warning" />
            <span class="title">{{ item.title }}</span>
            <span class="meta">@if (!parcel()) { {{ item.parcel.name }} · }{{ item.location }}</span>
            <span class="area">{{ item.area | hectares }}</span>
            <span class="day">{{ item.day }}. okt</span>
          </a>
          <button class="atar-button" data-variant="ghost" data-icon-only type="button"
            [atarTooltip]="(open ? 'Zatvori pregled' : 'Brzi pregled') + ' · ' + item.parcel.name"
            [attr.aria-expanded]="open" [attr.aria-controls]="open ? 'preview-' + item.id : null"
            (click)="preview.set(open ? null : item.id)">
            <atar-icon name="next" />
          </button>
          @if (open) {
            <atar-alert-preview [id]="'preview-' + item.id" [item]="item" />
          }
        </li>
      } @empty {
        <li class="atar-caption empty">Nema upozorenja za izabranu parcelu.</li>
      }
    </ul>
  `,
  styles: `
    h1 { margin: 0; font: var(--atar-panel-title); }
    :host { display: block; container-type: inline-size; }
    atar-select { margin-inline-start: var(--atar-gap-inline); }
    ul {
      display: grid;
      grid-template-columns: auto auto 1fr auto auto auto;
      column-gap: var(--atar-gap-control);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li, a.atar-list-item {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      column-gap: inherit;
    }
    li + li { border-block-start: 1px solid var(--atar-hairline); }
    li { align-items: center; }
    button { color: var(--atar-metadata); }
    button[aria-expanded="true"] atar-icon { transform: rotate(90deg); }
    atar-alert-preview { grid-column: 1 / -1; }
    a.atar-list-item {
      grid-column: 1 / -2;
      text-decoration: none;
      padding-block: var(--atar-gap-control);
      row-gap: var(--atar-gap-tight);
    }
    a atar-icon { color: var(--atar-warning); }
    .meta, .area, .day { color: var(--atar-metadata); font: var(--atar-caption); }
    .area, .day { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .day { padding-inline-start: var(--atar-gap-control); }
    .empty { padding: var(--atar-gap-control) var(--atar-gap-inline); }
    @container (max-width: 40rem) {
      ul { grid-template-columns: auto minmax(0, 1fr) auto auto; column-gap: var(--atar-gap-tight); }
      .meta { grid-area: 2 / 2; }
      .title, .meta { overflow-wrap: anywhere; }
      .area { grid-area: 2 / 3; }
      .day { padding: 0; }
    }
  `,
})
export class Alerts {
  private readonly router = inject(Router);
  protected readonly options = [
    { value: 'all', label: 'Sve parcele' },
    ...parcels.map(({ id, name }) => ({ value: id, label: name })),
  ];
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly filter = computed(() => this.params()?.get('parcel'));
  protected readonly parcel = computed(() => parcels.find(parcel => parcel.id === this.filter()));
  protected readonly items = computed(() => alerts.filter(a => !this.parcel() || a.parcel === this.parcel()));

  private readonly workspace = inject(Workspace);
  protected readonly preview = this.workspace.preview;
  private readonly rows = viewChildren<ElementRef<HTMLAnchorElement>>('row');

  constructor() {
    afterNextRender(() => {
      const index = this.items().findIndex(item => item.id === this.workspace.lastAlert());
      this.rows()[index]?.nativeElement.focus();
    });
  }

  protected filterBy(value: string) {
    void this.router.navigate(['/app/alerts'], { queryParams: { parcel: value === 'all' ? null : value } });
  }
}
