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
    :host:has(noro-login) {
      padding: 0;
      place-items: stretch;
    }
    main:has(noro-login) {
      --login-width: min(var(--noro-login-width), 100% - 2 * var(--noro-gap-panel));
      inline-size: 100%;
      padding: 0;
      justify-items: center;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto 1fr;
      .brand {
        grid-area: 1 / 1;
        justify-self: start;
        align-self: start;
        margin: var(--noro-login-inset) 0 0 var(--noro-login-inset);
        font: var(--noro-heading);
        letter-spacing: -.04em;
        --noro-mark-size: 2rem;
      }
      router-outlet { display: none; }
      @media (min-width: 58rem) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-template-rows: 1fr auto 1fr;
        column-gap: 0;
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
