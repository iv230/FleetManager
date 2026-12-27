import { icaoTestRequestSchema, icaoTestResponseSchema } from '@fleet-manager/contracts';
import { json, Router, type ErrorRequestHandler } from 'express';
import {
  IcaoTestStore,
  InvalidIcaoDocument,
} from '../../infrastructure/persistence/json/icao-test-store.ts';

export function icaoTestRouter(directory: string): Router {
  const router = Router();
  const store = new IcaoTestStore(directory);

  router.get('/', async (_request, response) => {
    const icaoCode = await store.read();
    response.set('Cache-Control', 'no-store').json(icaoTestResponseSchema.parse({ icaoCode }));
  });

  router.put(
    '/',
    (request, response, next) => {
      if (!request.is('application/json')) {
        response.status(415).json({ error: 'Expected JSON' });
        return;
      }
      next();
    },
    json({ limit: '1kb', inflate: false }),
    async (request, response) => {
      const result = icaoTestRequestSchema.safeParse(request.body);
      if (!result.success) {
        response.status(400).json({ error: 'Expected a four-letter ICAO code' });
        return;
      }
      await store.save(result.data);
      response.status(204).end();
    },
  );

  const handleError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
    if (error instanceof InvalidIcaoDocument) {
      response.status(409).json({ error: 'Invalid ICAO test file' });
    } else if (
      error instanceof Error &&
      'status' in error &&
      typeof error.status === 'number' &&
      error.status < 500
    ) {
      response.status(error.status).json({ error: 'Invalid JSON body' });
    } else {
      response.status(500).json({ error: 'Cannot access ICAO test file' });
    }
  };
  router.use(handleError);
  return router;
}
