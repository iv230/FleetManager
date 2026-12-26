import assert from 'node:assert/strict';
import test from 'node:test';
import { missingBlankLines } from './lint-class-spacing.mts';

test('requires a blank line on both sides of a multiline member', () => {
  const code = [
    'class Example {',
    '  first = 1;',
    '  options = {',
    '    enabled: true,',
    '  };',
    '  second = 2;',
    '}',
  ];
  assert.deepEqual(missingBlankLines('example.ts', code.join('\n')), [3, 6]);
});

test('allows consecutive single-line members and comments after a blank line on Windows', () => {
  const code = [
    'class Example {',
    '  first = 1;',
    '  second = 2;',
    '',
    '  // A multiline method.',
    '  sum() {',
    '    return this.first + this.second;',
    '  }',
    '}',
  ];
  assert.deepEqual(missingBlankLines('example.ts', code.join('\r\n')), []);
});
