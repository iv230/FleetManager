import { enum as values, literal, strictObject, type infer as Infer } from 'zod/mini';

export const settingsPath = '/api/settings';

const preferences = {
  language: values(['auto', 'en', 'fr']),
  theme: values(['system', 'light', 'dark']),
};

export const settingsSchema = strictObject(preferences);
export type Settings = Infer<typeof settingsSchema>;

export const settingsDocumentSchema = strictObject({
  schemaVersion: literal(1),
  ...preferences,
});

export const settingsResponseSchema = strictObject({
  ...preferences,
  resolvedLanguage: values(['en', 'fr']),
});
export type SettingsResponse = Infer<typeof settingsResponseSchema>;

export const defaultSettings: Settings = { language: 'auto', theme: 'system' };
export type SettingsDocument = Infer<typeof settingsDocumentSchema>;
