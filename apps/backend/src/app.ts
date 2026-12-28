import type { Server } from 'node:http';
import { resolve } from 'node:path';
import {
  catalogResources,
  defaultSettings,
  helloPath,
  helloResponseSchema,
  icaoTestPath,
  settingsDocumentSchema,
  settingsPath,
  type HelloResponse,
} from '@fleet-manager/contracts';
import express from 'express';
import { jsonErrorHandler } from './api/middleware/json.ts';
import { resolveSettings, settingsRouter } from './api/routes/settings.ts';
import { icaoTestRouter } from './api/routes/icao-test.ts';
import { dataDirectory } from './config/data-directory.ts';
import { JsonStore } from './infrastructure/persistence/json/json-store.ts';

import { CatalogStore } from './infrastructure/persistence/json/catalog-store.ts';
import { airportsRouter } from './api/routes/airports.ts';
import { airlinesRouter } from './api/routes/airlines.ts';
import { aircraftTypesRouter } from './api/routes/aircraft-types.ts';
import { networksRouter } from './api/routes/networks.ts';
import { airframesRouter } from './api/routes/airframes.ts';
import { routesRouter } from './api/routes/routes.ts';

const host = '127.0.0.1';
const frontendOrigin = 'http://127.0.0.1:4200';

export function startServer(port: number, webRoot?: string, directory = dataDirectory()): Server {
  const app = express();
  const settings = new JsonStore(directory, 'settings.json', settingsDocumentSchema.parse);
  app.disable('x-powered-by');
  app.disable('etag');

  app.use((request, response, next) => {
    const origin = request.get('origin');
    const localAddress = `${host}:${request.socket.localPort}`;
    const allowedOrigin = webRoot ? `http://${localAddress}` : frontendOrigin;
    const validHost = webRoot ? request.get('host') === localAddress : request.hostname === host;
    if (
      !validHost ||
      ((origin !== undefined || ['POST', 'PUT', 'DELETE', 'PATCH'].includes(request.method)) &&
        origin !== allowedOrigin)
    ) {
      response.status(403).json({ error: 'Forbidden' });
      return;
    }
    next();
  });

  app.use([helloPath, icaoTestPath, settingsPath], (request, response, next) => {
    if (
      Object.keys(request.query).length ||
      (request.method !== 'PUT' &&
        (request.headers['transfer-encoding'] ||
          Number(request.headers['content-length'] ?? 0) > 0))
    ) {
      response.status(400).json({ error: 'No parameters expected' });
      return;
    }
    next();
  });

  app.get(helloPath, (_request, response) => {
    const greeting: HelloResponse = { message: 'Hello World!' };
    response.set('Cache-Control', 'no-store').json(helloResponseSchema.parse(greeting));
  });

  app.use(icaoTestPath, icaoTestRouter(directory));
  app.use(settingsPath, settingsRouter(settings));
  const catalog = new CatalogStore(directory);
  app.use(catalogResources.airports.path, airportsRouter(catalog));
  app.use(catalogResources.airlines.path, airlinesRouter(catalog));
  app.use(catalogResources.aircraftTypes.path, aircraftTypesRouter(catalog));
  app.use(catalogResources.networks.path, networksRouter(catalog));
  app.use(catalogResources.airframes.path, airframesRouter(catalog));
  app.use(catalogResources.routes.path, routesRouter(catalog));
  app.use(jsonErrorHandler);

  if (webRoot) {
    app.get('/', async (request, response) => {
      // Keep the UI reachable so it can report a damaged settings file.
      const saved = await settings.read().catch(() => null);
      const { resolvedLanguage } = resolveSettings(request, saved ?? defaultSettings);
      response.set('Cache-Control', 'no-store').redirect(`/${resolvedLanguage}/`);
    });
    app.use(express.static(webRoot));
    app.get(/^\/(en|fr)\/[\w/-]+$/, (request, response) => {
      if (!request.accepts('html')) {
        response.sendStatus(404);
        return;
      }
      response.sendFile(resolve(webRoot, request.params[0] === 'fr' ? 'fr' : 'en', 'index.html'));
    });
  }

  app.use((_request, response) => {
    response.status(404).json({ error: 'Not found' });
  });

  return app.listen(port, host);
}
