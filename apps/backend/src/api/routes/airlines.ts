import type { Router } from 'express';
import type { CatalogStore } from '../../infrastructure/persistence/json/catalog-store.ts';
import { collectionRouter } from './collection.ts';

export function airlinesRouter(store: CatalogStore): Router {
  return collectionRouter(store, 'airlines');
}
