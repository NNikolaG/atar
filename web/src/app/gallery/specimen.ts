import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { Tab, TabContent, TabList, TabPanel, Tabs } from '@angular/aria/tabs';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, ROUTER_OUTLET_DATA, RouterLink } from '@angular/router';

import { ActionMenu } from '../ui/action-menu/action-menu';
import type { CommandPalette } from '../ui/command-palette/command-palette';
import { ChangeFilter } from '../ui/change-filter/change-filter';
import { DateRange } from '../ui/date-range/date-range';
import { MultiSelect } from '../ui/multi-select/multi-select';
import { Pagination } from '../ui/pagination/pagination';
import { Select } from '../ui/select/select';
import { Toast } from '../ui/toast/toast';
import { Tooltip } from '../ui/tooltip/tooltip';
import { type CatalogPage, groups } from './catalog';
import { LayoutExamples } from './layout-examples';
import { ControlExamples } from './control-examples';
import { ParcelExample } from './parcel-example';
import { Icon } from '../ui/icon';

@Component({
  selector: 'noro-specimen',
  imports: [
    Icon,
    AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger, ActionMenu,
    ChangeFilter, DateRange, MultiSelect, Pagination, RouterLink, Select, Tab, TabContent, TabList,
    TabPanel, Tabs, Toast, Tooltip, LayoutExamples, ControlExamples,
  ],
  templateUrl: './specimen.html',
  styleUrl: './specimen.scss',
})
export class Specimen {
  private readonly palette = inject(ROUTER_OUTLET_DATA);

  protected openCommands() {
    (this.palette() as CommandPalette).open();
  }

  protected readonly page: CatalogPage = inject(ActivatedRoute).snapshot.data['page'];
  protected readonly id = this.page.path.split('/')[1];
  protected readonly siblings = groups.find(group => group.pages.includes(this.page))!.pages;
  protected readonly parcel = inject(ParcelExample);
  protected readonly disabled = signal(false);
  protected readonly enabled = signal(true);
  protected readonly progress = signal(60);
  protected readonly result = signal('');
  protected readonly options = [
    { value: 'north', label: 'Severni obod' },
    { value: 'east', label: 'Istočna padina' },
    { value: 'road', label: 'Uz prilazni put' },
  ];
  protected readonly questions = [
    { title: 'Kako da izaberem lokaciju?', text: 'U filteru „Lokacije” označi jedan ili više delova parcele.' },
    { title: 'Kako da uklonim filter?', text: 'Otvori listu i izaberi „Očisti izbor”.' },
  ];
}
