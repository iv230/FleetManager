import { randomUUID } from 'node:crypto';
import { catalogIdSchema, catalogResources, type Catalog } from '@fleet-manager/contracts';
import { Router, type Request, type Response } from 'express';
import { exportCatalog, importPortable } from '../../domain/catalog-exchange.ts';
import { CatalogConflict, ItemNotFound, mergeItems } from '../../domain/catalog.ts';
import {
  type CatalogStore,
  maxDocumentBytes,
} from '../../infrastructure/persistence/json/catalog-store.ts';
import { parseJson } from '../middleware/json.ts';

const itemBody = parseJson('64kb');
const importBody = parseJson(maxDocumentBytes);

function invalid(response: Response, issues: { path: PropertyKey[]; message: string }[]) {
  response.status(400).json({
    error: 'Invalid catalog data',
    issues: issues.map(({ path, message }) => ({ path, message })),
  });
}

export function collectionRouter<K extends keyof Catalog>(store: CatalogStore, key: K): Router {
  const router = Router();
  const resource = catalogResources[key];

  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    if (
      Object.keys(request.query).length ||
      (!['POST', 'PUT'].includes(request.method) &&
        (request.headers['transfer-encoding'] ||
          Number(request.headers['content-length'] ?? 0) > 0))
    ) {
      response.status(400).json({ error: 'No parameters expected' });
      return;
    }
    next();
  });

  router.param('id', (_request, response, next, id) => {
    if (!catalogIdSchema.safeParse(id).success) {
      response.status(400).json({ error: 'Invalid identifier' });
      return;
    }
    next();
  });

  router.get('/', async (_request, response) => {
    response.json((await store.read(key)).items);
  });

  router.get('/export', async (_request, response) => {
    const file = exportCatalog(await store.snapshot(), key);
    let bytes = Buffer.byteLength(JSON.stringify({ ...file, items: [] }));
    for (const item of file.items) {
      bytes += Buffer.byteLength(JSON.stringify(item)) + 1;
      if (bytes > maxDocumentBytes + 1)
        throw new CatalogConflict('Export exceeds the 5 MiB import limit');
    }
    response.json(file);
  });

  router.put('/import', ...importBody, async (request, response) => {
    const parsed = resource.file.safeParse(request.body);

    if (!parsed.success) return invalid(response, parsed.error.issues);

    const file = parsed.data;
    await store.update(key, (document, catalog) => {
      return file.schemaVersion === 3
        ? importPortable(catalog, file)
        : mergeItems(document.items, file.items);
    });

    response.status(204).end();
  });

  router.get('/:id', async (request, response) => {
    const item = (await store.read(key)).items.find((item) => item.id === request.params.id);

    if (!item) {
      response.status(404).json({ error: 'Item not found' });
      return;
    }

    response.json(item);
  });

  async function write(request: Request, response: Response) {
    const creating = request.method === 'POST';
    const id = creating ? randomUUID() : request.params.id;

    const body: unknown = request.body;

    if (!body || typeof body !== 'object' || Array.isArray(body) || 'id' in body) {
      response.status(400).json({ error: 'Expected an object without id' });
      return;
    }

    const parsed = resource.item.safeParse({ ...body, id });

    if (!parsed.success) return invalid(response, parsed.error.issues);

    await store.update(key, (document) => {
      const items: { id: string }[] = document.items;
      if (creating) items.push(parsed.data);
      else {
        const index = items.findIndex((item) => item.id === id);
        if (index < 0) throw new ItemNotFound();
        items[index] = parsed.data;
      }
    });

    if (creating) response.location(`${resource.path}/${id}`).status(201);
    response.json(parsed.data);
  }

  router.post('/', ...itemBody, write);
  router.put('/:id', ...itemBody, write);
  router.delete('/:id', async (request, response) => {
    await store.update(key, (document) => {
      const index = document.items.findIndex((item) => item.id === request.params.id);
      if (index < 0) throw new ItemNotFound();
      document.items.splice(index, 1);
    });

    response.status(204).end();
  });
  return router;
}
