import {
  literal,
  nullable,
  regex,
  strictObject,
  string,
  toUpperCase,
  type infer as Infer,
} from 'zod/mini';

export const icaoTestPath = '/api/hello/icao';
export const icaoInputPattern = /^[A-Za-z]{4}$/;

const storedCode = string().check(regex(/^[A-Z]{4}$/));

export const icaoTestRequestSchema = strictObject({
  icaoCode: string().check(regex(icaoInputPattern), toUpperCase()),
});
export type IcaoTestRequest = Infer<typeof icaoTestRequestSchema>;

export const icaoTestResponseSchema = strictObject({ icaoCode: nullable(storedCode) });
export type IcaoTestResponse = Infer<typeof icaoTestResponseSchema>;

export const icaoTestDocumentSchema = strictObject({
  schemaVersion: literal(1),
  icaoCode: storedCode,
});
export type IcaoTestDocument = Infer<typeof icaoTestDocumentSchema>;
