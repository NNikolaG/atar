import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { alerts, parcels } from '../../core/preview-data';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { HectaresPipe } from '../../ui/hectares';

@Component({
  selector: 'atar-alerts',
  imports: [RouterLink, HectaresPipe, PageToolbarContent],
  template: `
    <ng-template atarPageToolbar>
      <h1>Upozorenja</h1>
      @if (parcel(); as filtered) {
        <span class="atar-chip">{{ filtered.name }}
          <a class="atar-button" data-icon-only data-variant="ghost" routerLink="/app/alerts"
            [attr.aria-label]="'Ukloni filter ' + filtered.name">
            <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m5 5 6 6m0-6-6 6"/></svg>
          </a>
        </span>
      }
    </ng-template>
    <ul>
      @for (item of items(); track item.id) {
        <li>
          <a class="atar-list-item" routerLink="/app/parcels" [queryParams]="{id: item.parcel.id}">
            <span class="title">{{ item.title }}</span>
            <span class="meta">@if (!parcel()) { {{ item.parcel.name }} · }{{ item.location }} · {{ item.area | hectares }}</span>
            <span class="day">{{ item.day }}. okt</span>
          </a>
        </li>
      } @empty {
        <li class="atar-caption empty">Nema upozorenja za izabranu parcelu.</li>
      }
    </ul>
  `,
  styles: `
    h1 { margin: 0; font: var(--atar-panel-title); }
    ul { margin: 0; padding: 0; list-style: none; }
    li + li { border-block-start: 1px solid var(--atar-divider); }
    a.atar-list-item { text-decoration: none; gap: var(--atar-gap-stack); padding-block: var(--atar-gap-control); }
    .title { flex: none; }
    .meta { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--atar-text-muted); }
    .day { margin-inline-start: auto; flex: none; color: var(--atar-text-muted); font-variant-numeric: tabular-nums; }
    .empty { padding: var(--atar-gap-control) var(--atar-gap-inline); }
    @media (max-width: 35rem) {
      a.atar-list-item { flex-wrap: wrap; row-gap: 0; }
      .meta { order: 1; flex-basis: 100%; }
    }
  `,
})
export class Alerts {
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly filter = computed(() => this.params()?.get('parcel'));
  protected readonly parcel = computed(() => parcels.find(parcel => parcel.id === this.filter()));
  protected readonly items = computed(() => alerts.filter(a => !this.filter() || a.parcel.id === this.filter()));
}
