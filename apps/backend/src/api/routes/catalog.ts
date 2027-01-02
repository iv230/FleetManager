import {
  type CatalogFile,
  catalogFileSchema,
  catalogKeys,
  catalogLimit,
  restoreSchema,
} from '@fleet-manager/contracts';
import { Router } from 'express';
import { exportAll, mergeCatalog } from '../../domain/catalog-exchange.ts';
import { CatalogConflict } from '../../domain/catalog.ts';
import {
  type CatalogStore,
  maxDocumentBytes,
} from '../../infrastructure/persistence/json/catalog-store.ts';
import { jsonBody, parseJson } from '../middleware/json.ts';

function checkSizes(file: CatalogFile) {
  for (const key of catalogKeys) {
    const collection = file[key];
    let bytes = Buffer.byteLength(JSON.stringify({ ...collection, items: [] }));
    for (const item of collection.items) {
      bytes += Buffer.byteLength(JSON.stringify(item)) + 1;
      if (bytes > maxDocumentBytes + 1) throw new CatalogConflict(`${key} exceeds the 5 MiB limit`);
    }
  }
}

export function catalogRouter(store: CatalogStore): Router {
  const router = Router();
  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    if (
      Object.keys(request.query).length ||
      (request.method === 'GET' &&
        (request.headers['transfer-encoding'] ||
          Number(request.headers['content-length'] ?? 0) > 0))
    ) {
      response.status(400).json({ error: 'No parameters expected' });
      return;
    }
    next();
  });

  router.get('/export', async (_request, response) => {
    const file = exportAll(await store.snapshot());
    checkSizes(file);
    response.json(file);
  });

  router.put('/import', ...parseJson(catalogLimit), async (request, response) => {
    const parsed = catalogFileSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        error: 'Invalid catalog file',
        issues: parsed.error.issues.slice(0, 5).map(({ path, message }) => ({ path, message })),
      });
      return;
    }
    checkSizes(parsed.data);
    await store.modify((catalog) => mergeCatalog(catalog, parsed.data));
    response.status(204).end();
  });

  router.get('/snapshots', async (_request, response) => {
    response.json(await store.backups.list());
  });

  router.post('/restore', ...jsonBody, async (request, response) => {
    const parsed = restoreSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Invalid snapshot identifier' });
      return;
    }
    await store.modify(async (catalog) => {
      Object.assign(catalog, await store.backups.load(parsed.data.id));
    });
    response.status(204).end();
  });
  return router;
}
