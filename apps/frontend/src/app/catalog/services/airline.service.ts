import { Injectable } from '@angular/core';
import { catalogResources } from '@fleet-manager/contracts';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class AirlineService extends CatalogService<'airlines'> {
  protected readonly resource = catalogResources.airlines;
}
