import { json, type ErrorRequestHandler, type RequestHandler } from 'express';
import { InvalidJsonDocument } from '../../infrastructure/persistence/json/json-store.ts';

export const jsonBody: RequestHandler[] = [
  (request, response, next) => {
    if (!request.is('application/json')) {
      response.status(415).json({ error: 'Expected JSON' });
      return;
    }
    next();
  },
  json({ limit: '1kb', inflate: false }),
];

export const jsonErrorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  if (error instanceof InvalidJsonDocument) {
    response.status(409).json({ error: 'Invalid JSON file' });
  } else if (
    error instanceof Error &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status < 500
  ) {
    response.status(error.status).json({ error: 'Invalid JSON body' });
  } else {
    response.status(500).json({ error: 'Cannot access JSON file' });
  }
};
