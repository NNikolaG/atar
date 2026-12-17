import { inject } from '@angular/core';
import type { components } from '../api/schema';
import { Auth } from './auth';
import type { User } from './auth-api';

export type Permission = components['schemas']['AdminPermission'];

export function allowed(user: User | null, permission: Permission): boolean {
  return !!user?.email_verified && !user.suspended && (user.role === 'superadmin' || user.permissions?.includes(permission) === true);
}

export function adminHome(user: User | null) {
  if (allowed(user, 'overview.read')) return '/admin';
  if (allowed(user, 'users.read')) return '/admin/users';
  if (allowed(user, 'subscriptions.read')) return '/admin/subscriptions';
  if (allowed(user, 'audit.read')) return '/admin/audit-log';
  return null;
}

export function injectAccess() {
  const auth = inject(Auth);
  return (permission: Permission) => allowed(auth.user(), permission);
}
