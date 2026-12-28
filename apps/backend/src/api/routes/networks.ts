import type { Router } from 'express';
import type { CatalogStore } from '../../infrastructure/persistence/json/catalog-store.ts';
import { collectionRouter } from './collection.ts';

export function networksRouter(store: CatalogStore): Router {
  return collectionRouter(store, 'networks');
}
