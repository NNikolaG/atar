import { Component, DestroyRef, inject, signal } from '@angular/core';

export type ToastTone = 'success' | 'error';

@Component({
  selector: 'atar-toast',
  template: `
    <div role="status" aria-atomic="true">
      @if (tone() === 'success' && message()) {
        <div class="notice">
          <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7"/>
            <path d="m5 8 2 2 4-4"/>
          </svg>
          {{ message() }}
        </div>
      }
    </div>
    <div role="alert" aria-atomic="true">
      @if (tone() === 'error' && message()) {
        <div class="notice" data-tone="error">
          <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7"/>
            <path d="M8 4.5v4m0 3v.01"/>
          </svg>
          {{ message() }}
          <button type="button" class="atar-button" data-icon-only data-variant="ghost"
            aria-label="Zatvori poruku" (click)="dismiss()">
            <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>
          </button>
        </div>
      }
    </div>
  `,
  styleUrl: './toast.scss',
})
export class Toast {
  protected readonly message = signal('');
  protected readonly tone = signal<ToastTone>('success');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Potvrda nestaje posle četiri sekunde; greška ostaje dok je korisnik ne zatvori ili ne stigne nova poruka. */
  show(message: string, tone: ToastTone = 'success') {
    clearTimeout(this.timer);
    this.tone.set(tone);
    this.message.set(message);
    if (tone === 'success') this.timer = setTimeout(() => this.message.set(''), 4000);
  }

  dismiss() {
    clearTimeout(this.timer);
    this.message.set('');
  }
}
