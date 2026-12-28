import { icaoTestRequestSchema, icaoTestResponseSchema } from '@fleet-manager/contracts';
import { Router } from 'express';
import { IcaoTestStore } from '../../infrastructure/persistence/json/icao-test-store.ts';
import { jsonBody } from '../middleware/json.ts';

export function icaoTestRouter(directory: string): Router {
  const router = Router();
  const store = new IcaoTestStore(directory);

  router.get('/', async (_request, response) => {
    const icaoCode = await store.read();
    response.set('Cache-Control', 'no-store').json(icaoTestResponseSchema.parse({ icaoCode }));
  });

  router.put('/', ...jsonBody, async (request, response) => {
    const result = icaoTestRequestSchema.safeParse(request.body);
    if (!result.success) {
      response.status(400).json({ error: 'Expected a four-letter ICAO code' });
      return;
    }
    await store.save(result.data);
    response.status(204).end();
  });

  return router;
}
