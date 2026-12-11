import { Component, input, model } from '@angular/core';

@Component({
  selector: 'atar-pagination',
  template: `
    <nav [attr.aria-label]="label()">
      <button type="button" class="atar-button" data-icon-only aria-label="Prethodna stranica"
        [attr.aria-disabled]="page() <= 1" (click)="move(-1)">
        <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>
      </button>
      <div role="status" aria-atomic="true">
        Stranica {{ page() }} od {{ pages() }}
        <progress class="atar-progress" [value]="page()" [max]="pages()" aria-label="Položaj u rezultatima"></progress>
      </div>
      <button type="button" class="atar-button" data-icon-only aria-label="Sledeća stranica"
        [attr.aria-disabled]="page() >= pages()" (click)="move(1)">
        <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>
      </button>
    </nav>
  `,
  styleUrl: './pagination.scss',
})
export class Pagination {
  readonly label = input.required<string>();
  readonly pages = input.required<number>();
  readonly page = model(1);

  protected move(delta: number) {
    const next = this.page() + delta;
    if (next >= 1 && next <= this.pages()) this.page.set(next);
  }
}
