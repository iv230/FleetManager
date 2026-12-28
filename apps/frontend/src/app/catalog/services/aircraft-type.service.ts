import { Injectable } from '@angular/core';
import { catalogResources } from '@fleet-manager/contracts';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class AircraftTypeService extends CatalogService<'aircraftTypes'> {
  protected readonly resource = catalogResources.aircraftTypes;
}
