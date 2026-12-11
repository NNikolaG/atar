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
  templateUrl: './action-menu.html',
})
export class ActionMenu {
  private readonly trigger = viewChild.required(MenuTrigger);
  protected readonly point = signal<{ x: number; y: number } | null>(null);

  readonly label = input.required<string>();
  readonly actions = input.required<readonly MenuAction[]>();
  readonly selected = output<string>();

  openContext(event: MouseEvent) {
    if (event.shiftKey && event.button === 2) return;
    event.preventDefault();
    this.point.set(event.button === 2 ? { x: event.clientX, y: event.clientY } : null);
    this.trigger().open();
  }
}
