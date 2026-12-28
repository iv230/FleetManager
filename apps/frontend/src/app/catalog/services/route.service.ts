import { Injectable } from '@angular/core';
import { catalogResources } from '@fleet-manager/contracts';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class RouteService extends CatalogService<'routes'> {
  protected readonly resource = catalogResources.routes;
}
