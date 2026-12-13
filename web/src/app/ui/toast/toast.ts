import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Icon } from '../icon';

export type ToastTone = 'success' | 'error';

@Component({
  imports: [Icon],
  selector: 'noro-toast',
  template: `
    <div role="status" aria-atomic="true">
      @if (tone() === 'success' && message()) {
        <div class="notice">
          @defer (on immediate) { <noro-icon name="checkedCircle" /> }
          @placeholder { <span class="noro-icon" aria-hidden="true"></span> }
          {{ message() }}
        </div>
      }
    </div>
    <div role="alert" aria-atomic="true">
      @if (tone() === 'error' && message()) {
        <div class="notice" data-tone="error">
          @defer (on immediate) { <noro-icon name="warning" /> }
          @placeholder { <span class="noro-icon" aria-hidden="true"></span> }
          {{ message() }}
          <button type="button" class="noro-button" data-icon-only data-variant="ghost"
            aria-label="Zatvori poruku" (click)="dismiss()">
            @defer (on immediate) { <noro-icon name="close" /> }
            @placeholder { <span class="noro-icon" aria-hidden="true"></span> }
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
