import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Okvir za ekrane bez prijave: naziv proizvoda i jedna uska kolona, bez navigacije aplikacije. */
@Component({
  selector: 'atar-account-frame',
  imports: [RouterOutlet],
  template: `
    <main>
      <p class="brand">
        <svg viewBox="0 0 24 24" class="atar-icon" aria-hidden="true"><path d="M2 6 14 2l8 5-3 12-10 3-7-7zM2 15l11-4 1-9m-1 9 6 8"/></svg>
        Atar
      </p>
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: grid;
      place-items: start center;
      min-block-size: 100dvh;
      padding: var(--atar-gap-section) var(--atar-gap-stack);
      background: var(--atar-canvas);
    }
    main {
      display: grid;
      gap: var(--atar-gap-panel);
      inline-size: min(100%, var(--atar-account-width));
      padding-block-start: min(12dvh, 6rem);
      @media (max-width: 35rem) { padding-block-start: 0; }
    }
    .brand {
      display: flex;
      align-items: center;
      gap: var(--atar-gap-inline);
      margin: 0;
      font: var(--atar-panel-title);
      svg { color: var(--atar-action); }
    }
  `,
})
export class AccountFrame {}
