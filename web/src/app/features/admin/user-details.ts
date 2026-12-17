import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HectaresPipe } from '../../ui/hectares';
import { adminData, adminPage, routeId, type Schema } from './admin-data';
import { date, roles } from './labels';
import { LoadStatus } from './load-status';
import { PageControls } from './page-controls';
import { SubscriptionList } from './subscription-list';

@Component({
  selector: 'noro-user-details',
  imports: [RouterLink, HectaresPipe, LoadStatus, PageControls, SubscriptionList],
  templateUrl: './user-details.html',
  styleUrl: './content.scss',
})
export class UserDetails {
  private readonly id = routeId();
  protected readonly account = adminData<Schema['AdminUser']>(() => 'users/' + encodeURIComponent(this.id()));
  protected readonly history = adminPage<Schema['AdminSubscription']>('subscriptions', computed(() => ({ user_id: this.id() })));
  protected readonly date = date;
  protected readonly roles = roles;
}
