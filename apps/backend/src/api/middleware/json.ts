import { json, type ErrorRequestHandler, type RequestHandler } from 'express';
import { CatalogConflict, ItemNotFound } from '../../domain/catalog.ts';
import { InvalidJsonDocument } from '../../infrastructure/persistence/json/json-store.ts';

export function parseJson(limit: string | number): RequestHandler[] {
  return [
    (request, response, next) => {
      if (!request.is('application/json')) {
        response.status(415).json({ error: 'Expected JSON' });
        return;
      }
      next();
    },
    json({ limit, inflate: false }),
  ];
}

export const jsonBody = parseJson('1kb');

export const jsonErrorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  if (error instanceof ItemNotFound) {
    response.status(404).json({ error: 'Item not found' });
  } else if (error instanceof CatalogConflict) {
    response.status(409).json({ error: error.message });
  } else if (error instanceof InvalidJsonDocument) {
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
