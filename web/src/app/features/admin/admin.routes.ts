import { inject } from '@angular/core';
import { adminHome, allowed, type Permission } from '../../core/auth/admin-access';
import { Auth } from '../../core/auth/auth';
import { Router, type CanActivateFn, type Routes } from '@angular/router';
import { Admin } from './admin';
import { AuditLog } from './audit-log';
import { Overview } from './overview';
import { SubscriptionDetails } from './subscription-details';
import { Subscriptions } from './subscriptions';
import { UserDetails } from './user-details';
import { Users } from './users';

function requireAccess(permission: Permission): CanActivateFn {
  return () => {
    const user = inject(Auth).user();
    return allowed(user, permission) || inject(Router).parseUrl(adminHome(user) ?? '/parcels');
  };
}

export const adminRoutes: Routes = [{
  path: '',
  component: Admin,
  children: [
    { path: '', title: 'Administracija · Noro', component: Overview, canActivate: [requireAccess('overview.read')] },
    { path: 'users', title: 'Korisnici · Noro', component: Users, canActivate: [requireAccess('users.read')] },
    { path: 'users/:id', title: 'Korisnik · Noro', component: UserDetails, canActivate: [requireAccess('users.read')] },
    { path: 'subscriptions', title: 'Pretplate · Noro', component: Subscriptions, canActivate: [requireAccess('subscriptions.read')] },
    { path: 'subscriptions/:id', title: 'Pretplata · Noro', component: SubscriptionDetails, canActivate: [requireAccess('subscriptions.read')] },
    { path: 'audit-log', title: 'Dnevnik aktivnosti · Noro', component: AuditLog, canActivate: [requireAccess('audit.read')] },
  ],
}];
