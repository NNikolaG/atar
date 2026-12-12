import { Menu, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { Component, input, output, signal, viewChild } from '@angular/core';
import { Tooltip } from '../tooltip/tooltip';

export interface MenuAction {
  readonly value: string;
  readonly label: string;
}

@Component({
  imports: [Menu, MenuItem, MenuTrigger, Tooltip],
  selector: 'atar-action-menu',
  styleUrl: './action-menu.scss',
  template: `
    <button type="button" class="atar-button" data-variant="ghost" data-icon-only
      (pointerdown)="point.set(null)" (keydown)="point.set(null)"
      (keydown.shift.f10)="$event.preventDefault(); trigger.open()"
      ngMenuTrigger #trigger="ngMenuTrigger" [menu]="menu" [atarTooltip]="label()">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <circle cx="3" cy="8" r="1.25"/><circle cx="8" cy="8" r="1.25"/><circle cx="13" cy="8" r="1.25"/>
      </svg>
    </button>
    <div ngMenu #menu="ngMenu" class="atar-menu" [class.context]="point()"
      [style.--context-x.px]="point()?.x" [style.--context-y.px]="point()?.y"
      [attr.aria-label]="label()" (itemSelected)="$event && selected.emit($event)">
      @for (action of actions(); track action.value) {
        <div ngMenuItem class="atar-menu-item" [value]="action.value" [searchTerm]="action.label">{{ action.label }}</div>
      }
    </div>
  `,
})
export class ActionMenu {
  private readonly trigger = viewChild.required(MenuTrigger);
  protected readonly point = signal<{ x: number; y: number } | null>(null);

  readonly label = input.required<string>();
  readonly actions = input.required<readonly MenuAction[]>();
  readonly selected = output<string>();

  openContext(event: Event) {
    const pointer = event instanceof MouseEvent && event.button === 2;
    if (pointer && event.shiftKey) return;
    event.preventDefault();
    this.point.set(pointer ? { x: event.clientX, y: event.clientY } : null);
    this.trigger().open();
  }
}
