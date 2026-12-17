import { Routes } from '@angular/router';
import { Admin } from './admin';
import { AuditLog } from './audit-log';
import { Overview } from './overview';
import { SubscriptionDetails } from './subscription-details';
import { Subscriptions } from './subscriptions';
import { UserDetails } from './user-details';
import { Users } from './users';

export const adminRoutes: Routes = [{
  path: '',
  component: Admin,
  children: [
    { path: '', title: 'Administracija · Noro', component: Overview },
    { path: 'users', title: 'Korisnici · Noro', component: Users },
    { path: 'users/:id', title: 'Korisnik · Noro', component: UserDetails },
    { path: 'subscriptions', title: 'Pretplate · Noro', component: Subscriptions },
    { path: 'subscriptions/:id', title: 'Pretplata · Noro', component: SubscriptionDetails },
    { path: 'audit-log', title: 'Dnevnik pristupa · Noro', component: AuditLog },
  ],
}];
