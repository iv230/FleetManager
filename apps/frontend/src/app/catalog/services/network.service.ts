import { Injectable } from '@angular/core';
import { catalogResources } from '@fleet-manager/contracts';
import { CatalogService } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class NetworkService extends CatalogService<'networks'> {
  protected readonly resource = catalogResources.networks;
}
