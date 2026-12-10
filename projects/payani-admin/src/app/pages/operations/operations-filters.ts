import { Injectable, inject, signal } from '@angular/core';
import { AdminRouteListItem, OperatorResponse, TripApi } from '@payani/shared/api/trip-api';

/** Operators and routes for the filter drop-downs, loaded once per page. */
@Injectable()
export class OperationsLookups {
  private readonly api = inject(TripApi);
  readonly operators = signal<OperatorResponse[]>([]);
  readonly routes = signal<AdminRouteListItem[]>([]);

  constructor() {
    this.api.getAdminOperators().subscribe({
      next: (operators) => this.operators.set(operators),
      error: () => this.operators.set([]),
    });
    this.api
      .getAdminRoutes()
      .subscribe({ next: (routes) => this.routes.set(routes), error: () => this.routes.set([]) });
  }
}
