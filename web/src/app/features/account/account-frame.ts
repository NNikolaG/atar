import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Okvir za ekrane bez prijave: naziv proizvoda i forma, bez navigacije aplikacije. */
@Component({
  selector: 'noro-account-frame',
  imports: [RouterOutlet],
  template: `
    <main>
      <p class="brand">
        <i class="noro-mark" aria-hidden="true"></i>
        Noro
      </p>
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: grid;
      place-items: start center;
      min-block-size: 100dvh;
      padding: var(--noro-gap-section) var(--noro-gap-stack);
      background: var(--noro-canvas);
    }
    main {
      display: grid;
      gap: var(--noro-gap-panel);
      inline-size: min(100%, var(--noro-account-width));
      padding-block-start: min(12dvh, 6rem);
      @media (max-width: 35rem) { padding-block-start: 0; }
    }
    @media (min-width: 58rem) {
      main:has(noro-login) {
        inline-size: min(100%, var(--noro-workspace-width));
        grid-template-columns: var(--noro-account-width) minmax(0, 1fr);
        grid-template-rows: 1fr auto auto 1fr;
        column-gap: var(--noro-gap-section);
        padding-block-start: min(7dvh, 4rem);
        .brand { grid-area: 2 / 1; }
        router-outlet { display: none; }
      }
    }
    .brand {
      display: flex;
      align-items: center;
      gap: var(--noro-gap-inline);
      margin: 0;
      font: var(--noro-panel-title);
    }
  `,
})
export class AccountFrame {}
