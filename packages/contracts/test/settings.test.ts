import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultSettings,
  settingsDocumentSchema,
  settingsResponseSchema,
  settingsSchema,
} from '../src/index.ts';

test('settings distinguish saved preferences, the document version and the resolved locale', () => {
  const document = { schemaVersion: 1, ...defaultSettings };
  const response = { ...defaultSettings, resolvedLanguage: 'fr' };
  assert.deepEqual(settingsSchema.parse(defaultSettings), defaultSettings);
  assert.deepEqual(settingsDocumentSchema.parse(document), document);
  assert.deepEqual(settingsResponseSchema.parse(response), response);
  assert.equal(settingsSchema.safeParse(document).success, false);
  assert.equal(settingsSchema.safeParse(response).success, false);
  assert.equal(settingsDocumentSchema.safeParse(defaultSettings).success, false);
  assert.equal(
    settingsResponseSchema.safeParse({ ...response, resolvedLanguage: 'auto' }).success,
    false,
  );
});
