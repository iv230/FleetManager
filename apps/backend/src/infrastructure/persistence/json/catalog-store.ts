import { isDeepStrictEqual } from 'node:util';
import { CatalogBackups } from './catalog-backups.ts';
import { recover, replaceTogether } from './catalog-transaction.ts';
import { mkdir, open, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { type Catalog, catalogKeys, catalogResources } from '@fleet-manager/contracts';
import { CatalogConflict, validateCatalog } from '../../../domain/catalog.ts';
import { migrateCodes } from './migrate-codes.ts';
import { JsonStore } from './json-store.ts';

export const maxDocumentBytes = 5 * 1024 * 1024;

type Stores = { [K in keyof Catalog]: JsonStore<Catalog[K]> };

export class CatalogStore {
  readonly backups: CatalogBackups;
  private readonly directory: string;
  private readonly stores: Stores;
  private pending = Promise.resolve();

  constructor(root: string) {
    const directory = join(root, 'data');
    this.directory = directory;
    this.backups = new CatalogBackups(directory);
    this.stores = {
      airlines: new JsonStore(directory, 'airlines.json', async (value) =>
        catalogResources.airlines.document.parse(await migrateCodes(directory, 'airlines', value)),
      ),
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
      routes: new JsonStore(directory, 'routes.json', async (value) =>
        catalogResources.routes.document.parse(await migrateCodes(directory, 'routes', value)),
      ),
    };
  }

  private async readDocument<K extends keyof Catalog>(key: K): Promise<Catalog[K]> {
    const store: JsonStore<Catalog[K]> = this.stores[key];
    return (
      (await store.read()) ??
      ({ schemaVersion: catalogResources[key].schemaVersion, entity: key, items: [] } as Catalog[K])
    );
  }

  private async readAll(): Promise<Catalog> {
    return {
      airlines: await this.readDocument('airlines'),
      aircraftTypes: await this.readDocument('aircraftTypes'),
      networks: await this.readDocument('networks'),
      airframes: await this.readDocument('airframes'),
      routes: await this.readDocument('routes'),
    };
  }

  read<K extends keyof Catalog>(key: K): Promise<Catalog[K]> {
    return this.locked(() => this.readDocument(key));
  }

  snapshot(): Promise<Catalog> {
    return this.locked(() => this.readAll());
  }

  update<K extends keyof Catalog>(
    key: K,
    change: (document: Catalog[K], catalog: Catalog) => undefined | boolean,
  ): Promise<void> {
    return this.modify((catalog) => {
      change(catalog[key], catalog);
    });
  }

  modify(change: (catalog: Catalog) => void | Promise<void>): Promise<void> {
    return this.locked(async () => {
      const current = await this.readAll();
      validateCatalog(current);
      const next = structuredClone(current);
      await change(next);
      validateCatalog(next);
      const keys = catalogKeys.filter((key) => !isDeepStrictEqual(current[key], next[key]));
      if (!keys.length) return;
      for (const key of keys) {
        if (Buffer.byteLength(JSON.stringify(next[key])) > maxDocumentBytes)
          throw new CatalogConflict('Collection exceeds import size limit');
      }
      await this.backups.save(current);
      const save = <K extends keyof Catalog>(key: K) => {
        const store: JsonStore<Catalog[K]> = this.stores[key];
        return store.save(next[key]);
      };
      if (keys.length === 1 && keys[0]) await save(keys[0]);
      else await replaceTogether(this.directory, keys, save);
    });
  }

  private locked<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.pending.then(() => this.runLocked(operation));
    this.pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async runLocked<T>(operation: () => Promise<T>): Promise<T> {
    await mkdir(this.directory, { recursive: true });
    // Cover the complete read-validate-replace cycle across desktop instances.
    const lock = join(this.directory, 'catalog.lock');
    const handle = await open(lock, 'wx').catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'EEXIST') throw new CatalogConflict('Catalog is locked');
      throw error;
    });
    try {
      await recover(this.directory);
      return await operation();
    } finally {
      await handle.close();
      await rm(lock);
    }
  }
}
