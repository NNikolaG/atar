import { Component, input, type Signal } from '@angular/core';

interface LoadState {
  ready: Signal<boolean>;
  loading: Signal<boolean>;
  error: Signal<unknown>;
  reload(): void;
}

@Component({
  selector: 'atar-collection-status',
  template: `
    @if (state().error()) {
      <div class="atar-inline atar-caption">
        <span role="alert">{{ state().ready() ? staleMessage() : errorMessage() }}</span>
        <button type="button" class="atar-button" data-variant="ghost" (click)="state().reload()">Pokušaj ponovo</button>
      </div>
    } @else if (state().loading()) {
      <div class="atar-caption" role="status">
        @if (state().ready() || compact()) { <span class="atar-spinner" aria-hidden="true"></span> }
        {{ state().ready() ? 'Osvežavanje…' : loadingMessage() }}
        @if (!state().ready() && !compact()) {
          @for (row of [1, 2, 3]; track row) {
            <span class="atar-skeleton" aria-hidden="true"></span>
          }
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    :host:empty { display: none; }
    div { padding: var(--atar-gap-inline); }
    .atar-inline { flex-wrap: wrap; }
    .atar-spinner { vertical-align: middle; }
    .atar-skeleton { block-size: var(--atar-control-height); inline-size: 72%; }
    .atar-skeleton:last-child { inline-size: 46%; }
  `,
})
export class CollectionStatus {
  readonly state = input.required<LoadState>();
  readonly compact = input(false);
  readonly loadingMessage = input.required<string>();
  readonly errorMessage = input.required<string>();
  readonly staleMessage = input.required<string>();
}
