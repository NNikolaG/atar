import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../../core/auth/auth';

@Component({
  selector: 'noro-admin',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  styleUrl: './admin.scss',
  templateUrl: './admin.html',
})
export class Admin {
  protected readonly auth = inject(Auth);
  protected readonly sections = [
    { path: '/admin', label: 'Pregled' },
    { path: '/admin/users', label: 'Korisnici' },
    { path: '/admin/subscriptions', label: 'Pretplate' },
    { path: '/admin/audit-log', label: 'Dnevnik' },
  ];
}
