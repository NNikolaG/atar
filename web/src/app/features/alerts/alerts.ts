import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { alerts } from '../../core/preview-data';
import { HectaresPipe } from '../../ui/hectares';

@Component({
  selector: 'atar-alerts',
  imports: [RouterLink, HectaresPipe],
  template: `
    <div class="atar-stack">
      <h1>Upozorenja</h1>
      @if (filter()) { <a routerLink="/app/alerts">Sva upozorenja</a> }
      @for (item of items(); track item.id) {
        <article class="atar-panel atar-stack">
          <div class="atar-inline">
            <h2 class="atar-panel-title">{{ item.title }}</h2>
            <span class="atar-caption">{{ item.day }}. oktobar</span>
          </div>
          <span>{{ item.location }} · {{ item.area | hectares }}</span>
          <a routerLink="/app/parcels" [queryParams]="{id: item.parcel.id}">{{ item.parcel.name }} →</a>
        </article>
      } @empty { <p>Nema upozorenja za izabranu parcelu.</p> }
    </div>
  `,
  styles: `
    h1 { margin: 0; font: var(--atar-heading); }
    .atar-stack { font: var(--atar-label); }
    a { color: var(--atar-action); align-self: start; text-decoration: none; }
    a:hover { text-decoration: underline; }
  `,
})
export class Alerts {
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly filter = computed(() => this.params()?.get('parcel'));
  protected readonly items = computed(() => alerts.filter(a => !this.filter() || a.parcel.id === this.filter()));
}
