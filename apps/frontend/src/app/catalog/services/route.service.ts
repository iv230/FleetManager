import { Injectable } from '@angular/core';
import {
  catalogResources,
  routePairPath,
  routePairSchema,
  routeSchema,
  type Route,
  type RoutePairInput,
} from '@fleet-manager/contracts';
import { defer, map, type Observable } from 'rxjs';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class RouteService extends CatalogService<'routes'> {
  protected readonly resource = catalogResources.routes;

  createPair(input: RoutePairInput): Observable<Route[]> {
    return defer(() => this.http.post<unknown>(routePairPath, routePairSchema.parse(input))).pipe(
      map((value) => {
        if (!Array.isArray(value) || value.length !== 2) throw new Error('Expected two sectors');

        return value.map((item) => routeSchema.parse(item));
      }),
    );
  }
}
