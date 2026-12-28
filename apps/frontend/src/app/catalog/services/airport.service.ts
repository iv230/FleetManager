import { Injectable } from '@angular/core';
import { catalogResources } from '@fleet-manager/contracts';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class AirportService extends CatalogService<'airports'> {
  protected readonly resource = catalogResources.airports;
}
