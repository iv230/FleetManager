import {
  defaultSettings,
  type SettingsDocument,
  settingsResponseSchema,
  settingsSchema,
  type Settings,
  type SettingsResponse,
} from '@fleet-manager/contracts';
import { Router, type Request } from 'express';
import type { JsonStore } from '../../infrastructure/persistence/json/json-store.ts';
import { jsonBody } from '../middleware/json.ts';

export function resolveSettings(request: Request, settings: Settings): SettingsResponse {
  const { theme, language } = settings;
  const resolvedLanguage =
    language === 'auto' ? request.acceptsLanguages('en', 'fr') || 'en' : language;
  return settingsResponseSchema.parse({ theme, language, resolvedLanguage });
}

export function settingsRouter(store: JsonStore<SettingsDocument>): Router {
  const router = Router();

  router.get('/', async (request, response) => {
    const settings = (await store.read()) ?? defaultSettings;
    response.set('Cache-Control', 'no-store').json(resolveSettings(request, settings));
  });

  router.put('/', ...jsonBody, async (request, response) => {
    const result = settingsSchema.safeParse(request.body);
    if (!result.success) {
      response.status(400).json({ error: 'Invalid settings' });
      return;
    }
    await store.save({ schemaVersion: 1, ...result.data });
    response.json(resolveSettings(request, result.data));
  });

  return router;
}
