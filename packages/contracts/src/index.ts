import { strictObject, string, minLength, type infer as Infer } from 'zod/mini';

export const helloPath = '/api/hello';
export const helloResponseSchema = strictObject({
  message: string().check(minLength(1)),
});
export type HelloResponse = Infer<typeof helloResponseSchema>;

export * from './catalog.ts';
export * from './icao-test.ts';
export * from './settings.ts';
