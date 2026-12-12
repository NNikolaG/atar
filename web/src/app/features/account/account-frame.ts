import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Okvir za ekrane bez prijave: naziv proizvoda i jedna uska kolona, bez navigacije aplikacije. */
@Component({
  selector: 'atar-account-frame',
  imports: [RouterOutlet],
  template: `
    <main>
      <p class="brand">
        <i class="atar-mark" aria-hidden="true"></i>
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
    }
  `,
})
export class AccountFrame {}
