import { Component, input, type Signal } from '@angular/core';

interface LoadState {
  ready: Signal<boolean>;
  loading: Signal<boolean>;
  error: Signal<unknown>;
  reload(): void;
}

@Component({
  selector: 'noro-collection-status',
  template: `
    @if (state().error()) {
      <div class="noro-inline noro-caption">
        <span role="alert">{{ state().ready() ? staleMessage() : errorMessage() }}</span>
        <button type="button" class="noro-button" data-variant="ghost" (click)="state().reload()">Pokušaj ponovo</button>
      </div>
    } @else if (state().loading()) {
      <div class="noro-caption" role="status">
        @if (state().ready() || compact()) { <span class="noro-spinner" aria-hidden="true"></span> }
        {{ state().ready() ? 'Osvežavanje…' : loadingMessage() }}
        @if (!state().ready() && !compact()) {
          @for (row of [1, 2, 3]; track row) {
            <span class="noro-skeleton" aria-hidden="true"></span>
          }
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    :host:empty { display: none; }
    div { padding: var(--noro-gap-inline); }
    .noro-inline { flex-wrap: wrap; }
    .noro-spinner { vertical-align: middle; }
    .noro-skeleton { block-size: var(--noro-control-height); inline-size: 72%; }
    .noro-skeleton:last-child { inline-size: 46%; }
  `,
})
export class CollectionStatus {
  readonly state = input.required<LoadState>();
  readonly compact = input(false);
  readonly loadingMessage = input.required<string>();
  readonly errorMessage = input.required<string>();
  readonly staleMessage = input.required<string>();
}
