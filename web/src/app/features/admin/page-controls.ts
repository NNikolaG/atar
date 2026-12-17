import { Component, input } from '@angular/core';
import type { adminPage } from './admin-data';

@Component({
  selector: 'noro-page-controls',
  templateUrl: './page-controls.html',
  styleUrl: './content.scss',
})
export class PageControls {
  readonly page = input.required<Pick<ReturnType<typeof adminPage>, 'number' | 'hasNext' | 'next' | 'previous'>>();
}
