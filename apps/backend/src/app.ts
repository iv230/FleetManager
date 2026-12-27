import type { Server } from 'node:http';
import {
  helloPath,
  helloResponseSchema,
  icaoTestPath,
  type HelloResponse,
} from '@fleet-manager/contracts';
import express from 'express';
import { icaoTestRouter } from './api/routes/icao-test.ts';
import { dataDirectory } from './config/data-directory.ts';

const host = '127.0.0.1';
const frontendOrigin = 'http://127.0.0.1:4200';

export function startServer(port: number, webRoot?: string, directory = dataDirectory()): Server {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');

  app.use((request, response, next) => {
    const origin = request.get('origin');
    const localAddress = `${host}:${request.socket.localPort}`;
    const allowedOrigin = webRoot ? `http://${localAddress}` : frontendOrigin;
    const validHost = webRoot ? request.get('host') === localAddress : request.hostname === host;
    if (
      !validHost ||
      ((origin !== undefined || request.method === 'PUT') && origin !== allowedOrigin)
    ) {
      response.status(403).json({ error: 'Forbidden' });
      return;
    }
    next();
  });

  app.use([helloPath, icaoTestPath], (request, response, next) => {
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

  if (webRoot) {
    app.get('/', (request, response) => {
      const language = request.acceptsLanguages('en', 'fr') || 'en';
      response.redirect(`/${language}/`);
    });
    app.use(express.static(webRoot));
  }

  app.use((_request, response) => {
    response.status(404).json({ error: 'Not found' });
  });

  return app.listen(port, host);
}
