import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({
  selector: 'atar-toast',
  template: `
    <div role="status" aria-atomic="true">
      @if (message()) {
        <div class="notice">
          <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7"/>
            <path d="m5 8 2 2 4-4"/>
          </svg>
          {{ message() }}
        </div>
      }
    </div>
  `,
  styleUrl: './toast.scss',
})
export class Toast {
  protected readonly message = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  show(message: string) {
    clearTimeout(this.timer);
    this.message.set(message);
    this.timer = setTimeout(() => this.message.set(''), 4000);
  }
}
