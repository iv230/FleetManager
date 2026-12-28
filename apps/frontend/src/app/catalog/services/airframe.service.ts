import { Injectable } from '@angular/core';
import { catalogResources } from '@fleet-manager/contracts';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class AirframeService extends CatalogService<'airframes'> {
  protected readonly resource = catalogResources.airframes;
}
