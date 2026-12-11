import { Component, effect, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Notices } from './core/notices';
import { Toast } from './ui/toast/toast';

@Component({
  selector: 'atar-root',
  imports: [RouterOutlet, Toast],
  template: '<router-outlet /><atar-toast />',
})
export class App {
  private readonly toast = viewChild.required(Toast);

  constructor() {
    const notices = inject(Notices);
    // Jedan toast za celu aplikaciju; poruke stižu iz problemInterceptor-a i servisa.
    effect(() => {
      const notice = notices.current();
      if (notice) this.toast().show(notice.message, notice.tone);
    });
  }
}
