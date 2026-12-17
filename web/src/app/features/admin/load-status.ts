import { Component, input, type ResourceRef } from '@angular/core';
import { ApiError } from '../../core/http/problem';

@Component({
  selector: 'noro-load-status',
  templateUrl: './load-status.html',
})
export class LoadStatus {
  readonly state = input.required<Pick<ResourceRef<unknown>, 'error' | 'isLoading' | 'reload'>>();
  protected status(error: Error) {
    return error instanceof ApiError ? error.problem.status : 0;
  }
}
