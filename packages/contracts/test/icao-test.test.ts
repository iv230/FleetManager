import assert from 'node:assert/strict';
import test from 'node:test';
import {
  icaoTestDocumentSchema,
  icaoTestRequestSchema,
  icaoTestResponseSchema,
} from '../src/index.ts';

test('normalizes four ASCII letters only on input', () => {
  assert.deepEqual(icaoTestRequestSchema.parse({ icaoCode: 'LfMn' }), { icaoCode: 'LFMN' });
  for (const icaoCode of ['', 'ABC', 'ABCDE', 'ABCD ', 'ÉABC', 'AB1C', 'ßAB', 42, null]) {
    assert.equal(icaoTestRequestSchema.safeParse({ icaoCode }).success, false);
  }
  assert.equal(icaoTestResponseSchema.safeParse({ icaoCode: null }).success, true);
  assert.equal(icaoTestResponseSchema.safeParse({ icaoCode: 'lfmn' }).success, false);
  assert.equal(
    icaoTestDocumentSchema.safeParse({ schemaVersion: 1, icaoCode: null }).success,
    false,
  );
});
