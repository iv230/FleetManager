import { randomUUID } from 'node:crypto';
import { routePairSchema } from '@fleet-manager/contracts';
import type { Router } from 'express';
import type { CatalogStore } from '../../infrastructure/persistence/json/catalog-store.ts';
import { parseJson } from '../middleware/json.ts';
import { collectionRouter } from './collection.ts';

export function routesRouter(store: CatalogStore): Router {
  const router = collectionRouter(store, 'routes');

  router.post('/pair', ...parseJson('64kb'), async (request, response) => {
    const parsed = routePairSchema.safeParse(request.body);

    if (!parsed.success) {
      response.status(400).json({ error: 'Invalid route pair' });
      return;
    }

    const { returnFlightNumber, ...sector } = parsed.data;
    const outbound = { ...sector, id: randomUUID() };
    const inbound = {
      ...sector,
      id: randomUUID(),
      flightNumber: returnFlightNumber,
      departureIcao: sector.arrivalIcao,
      arrivalIcao: sector.departureIcao,
    };

    await store.update('routes', (document) => {
      document.items.push(outbound, inbound);
    });

    response.status(201).json([outbound, inbound]);
  });

  return router;
}
