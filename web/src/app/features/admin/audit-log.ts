import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { adminPage, type Schema } from './admin-data';
import { date } from './labels';
import { ListFilters } from './list-filters';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';

@Component({
  selector: 'noro-audit-log',
  imports: [RouterLink, ListFilters, LoadStatus, PageControls],
  templateUrl: './audit-log.html',
  styleUrl: './content.scss',
})
export class AuditLog {
  protected readonly filters = signal<Record<string, string>>({});
  protected readonly page = adminPage<Schema['AdminAuditEntry']>('audit-log', this.filters);
  protected readonly date = date;
  protected readonly actions = new Map([
    ['overview', 'Pregled statistike'], ['users', 'Lista korisnika'], ['user', 'Pregled naloga'],
    ['subscriptions', 'Lista pretplata'], ['subscription', 'Pregled pretplate'],
    ['audit_log', 'Dnevnik pristupa'], ['grant', 'Dodeljena uloga superadministratora'],
    ['revoke', 'Ukinuta uloga superadministratora'],
  ]);
}
