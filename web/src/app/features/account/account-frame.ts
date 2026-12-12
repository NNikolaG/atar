import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Okvir za ekrane bez prijave: naziv proizvoda i jedna uska kolona, bez navigacije aplikacije. */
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
