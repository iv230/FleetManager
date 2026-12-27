import type { Server } from 'node:http';
import { helloPath, helloResponseSchema, type HelloResponse } from '@fleet-manager/contracts';
import express from 'express';

const host = '127.0.0.1';
const frontendOrigin = 'http://127.0.0.1:4200';

export function startServer(port: number, webRoot?: string): Server {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');

  app.use((request, response, next) => {
    const origin = request.get('origin');
    const localAddress = `${host}:${request.socket.localPort}`;
    const allowedOrigin = webRoot ? `http://${localAddress}` : frontendOrigin;
    const validHost = webRoot ? request.get('host') === localAddress : request.hostname === host;
    if (!validHost || (origin && origin !== allowedOrigin)) {
      response.status(403).json({ error: 'Forbidden' });
      return;
    }
    next();
  });

  app.get(helloPath, (request, response) => {
    if (
      Object.keys(request.query).length ||
      request.headers['transfer-encoding'] ||
      Number(request.headers['content-length'] ?? 0) > 0
    ) {
      response.status(400).json({ error: 'No parameters expected' });
      return;
    }
    const greeting: HelloResponse = { message: 'Hello World!' };
    response.set('Cache-Control', 'no-store').json(helloResponseSchema.parse(greeting));
  });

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
