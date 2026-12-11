import { Menu, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { Component, input, output } from '@angular/core';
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
  readonly label = input.required<string>();
  readonly actions = input.required<readonly MenuAction[]>();
  readonly selected = output<string>();
}
