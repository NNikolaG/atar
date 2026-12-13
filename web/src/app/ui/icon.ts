import { Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  tablerAlertCircle, tablerArrowLeft, tablerBell, tablerCalendar,
  tablerCheck, tablerChevronDown, tablerChevronLeft, tablerChevronRight,
  tablerCircleCheck, tablerCircleHalf2, tablerCopy, tablerCurrentLocation,
  tablerDeviceDesktop, tablerDeviceMobile, tablerDots, tablerDownload,
  tablerEye, tablerEyeOff, tablerInfoCircle, tablerLayoutGrid,
  tablerLayoutSidebar, tablerLayoutSidebarRight, tablerList, tablerLogout,
  tablerMap2, tablerMaximize, tablerMenu2, tablerMinus,
  tablerPencil, tablerPlayerPause, tablerPlayerPlay, tablerPlus,
  tablerRefresh, tablerSearch, tablerStack2, tablerStar,
  tablerUser, tablerX, tablerZoomIn,
} from '@ng-icons/tabler-icons';
import { tablerStarFill } from '@ng-icons/tabler-icons/fill';

const icons = {
  account: tablerUser,
  alerts: tablerBell,
  back: tablerArrowLeft,
  calendar: tablerCalendar,
  catalog: tablerLayoutGrid,
  center: tablerCurrentLocation,
  check: tablerCheck,
  checkedCircle: tablerCircleCheck,
  close: tablerX,
  copy: tablerCopy,
  desktop: tablerDeviceDesktop,
  dots: tablerDots,
  down: tablerChevronDown,
  download: tablerDownload,
  edit: tablerPencil,
  eye: tablerEye,
  eyeOff: tablerEyeOff,
  fit: tablerMaximize,
  info: tablerInfoCircle,
  layers: tablerStack2,
  leftPanel: tablerLayoutSidebar,
  list: tablerList,
  logout: tablerLogout,
  menu: tablerMenu2,
  minus: tablerMinus,
  mobile: tablerDeviceMobile,
  next: tablerChevronRight,
  parcels: tablerMap2,
  pause: tablerPlayerPause,
  play: tablerPlayerPlay,
  plus: tablerPlus,
  previous: tablerChevronLeft,
  refresh: tablerRefresh,
  rightPanel: tablerLayoutSidebarRight,
  search: tablerSearch,
  star: tablerStar,
  starFilled: tablerStarFill,
  theme: tablerCircleHalf2,
  warning: tablerAlertCircle,
  zoomIn: tablerZoomIn,
};

export type IconName = keyof typeof icons;

/** Dekorativna ikona. Pristupačan naziv pripada kontroli koja je sadrži. */
@Component({
  selector: 'noro-icon',
  imports: [NgIcon],
  host: { class: 'noro-icon', 'aria-hidden': 'true' },
  template: '<ng-icon role="presentation" [svg]="icons[name()]" size="100%" strokeWidth="var(--noro-icon-weight)" />',
  styles: ':host { display: inline-flex; }',
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly icons = icons;
}
