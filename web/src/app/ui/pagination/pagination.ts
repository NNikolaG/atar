import { Component, input, model } from '@angular/core';
import { Icon } from '../icon';

@Component({
  imports: [Icon],
  selector: 'noro-pagination',
  template: `
    <nav [attr.aria-label]="label()">
      <button type="button" class="noro-button" data-icon-only aria-label="Prethodna stranica"
        [attr.aria-disabled]="page() <= 1" (click)="move(-1)">
        <noro-icon name="previous" />
      </button>
      <div role="status" aria-atomic="true">
        Stranica {{ page() }} od {{ pages() }}
        <progress class="noro-progress" [value]="page()" [max]="pages()" aria-label="Položaj u rezultatima"></progress>
      </div>
      <button type="button" class="noro-button" data-icon-only aria-label="Sledeća stranica"
        [attr.aria-disabled]="page() >= pages()" (click)="move(1)">
        <noro-icon name="next" />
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
