import { mkdir, open, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { type Catalog, catalogResources } from '@fleet-manager/contracts';
import { CatalogConflict, validateCatalog } from '../../../domain/catalog.ts';
import { JsonStore } from './json-store.ts';

export const maxDocumentBytes = 5 * 1024 * 1024;

type Stores = { [K in keyof Catalog]: JsonStore<Catalog[K]> };

export class CatalogStore {
  private readonly directory: string;
  private readonly stores: Stores;
  private pending = Promise.resolve();

  constructor(root: string) {
    const directory = join(root, 'data');
    this.directory = directory;
    this.stores = {
      airports: new JsonStore(directory, 'airports.json', catalogResources.airports.document.parse),
      airlines: new JsonStore(directory, 'airlines.json', catalogResources.airlines.document.parse),
      aircraftTypes: new JsonStore(
        directory,
        'aircraft-types.json',
        catalogResources.aircraftTypes.document.parse,
      ),
      networks: new JsonStore(directory, 'networks.json', catalogResources.networks.document.parse),
      airframes: new JsonStore(
        directory,
        'airframes.json',
        catalogResources.airframes.document.parse,
      ),
      routes: new JsonStore(directory, 'routes.json', catalogResources.routes.document.parse),
    };
  }

  async read<K extends keyof Catalog>(key: K): Promise<Catalog[K]> {
    const store: JsonStore<Catalog[K]> = this.stores[key];
    return (await store.read()) ?? ({ schemaVersion: 1, entity: key, items: [] } as Catalog[K]);
  }

  update<K extends keyof Catalog>(key: K, change: (document: Catalog[K]) => void): Promise<void> {
    const write = this.pending.then(() => this.commit(key, change));
    this.pending = write.catch(() => undefined);
    return write;
  }

  private async commit<K extends keyof Catalog>(key: K, change: (document: Catalog[K]) => void) {
    await mkdir(this.directory, { recursive: true });
    // Cover the complete read-validate-replace cycle across desktop instances.
    const lock = join(this.directory, 'catalog.lock');
    const handle = await open(lock, 'wx').catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'EEXIST') throw new CatalogConflict('Catalog is locked');
      throw error;
    });
    try {
      const catalog: Catalog = {
        airports: await this.read('airports'),
        airlines: await this.read('airlines'),
        aircraftTypes: await this.read('aircraftTypes'),
        networks: await this.read('networks'),
        airframes: await this.read('airframes'),
        routes: await this.read('routes'),
      };
      validateCatalog(catalog);
      change(catalog[key]);
      // Ensure every export fits the import limit.
      if (Buffer.byteLength(JSON.stringify(catalog[key])) > maxDocumentBytes)
        throw new CatalogConflict('Collection exceeds import size limit');
      validateCatalog(catalog);
      const store: JsonStore<Catalog[K]> = this.stores[key];
      await store.save(catalog[key]);
    } finally {
      await handle.close();
      await rm(lock);
    }
  }
}
