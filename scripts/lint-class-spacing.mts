import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';

export function missingBlankLines(path: string, text: string): number[] {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest);
  const violations: number[] = [];
  const line = (position: number) => file.getLineAndCharacterOfPosition(position).line;

  function visit(node: ts.Node): void {
    if (ts.isClassLike(node)) {
      let previous: ts.ClassElement | undefined;
      for (const member of node.members) {
        const start = member.getStart(file);
        if (previous) {
          const needsSpace =
            line(previous.getStart(file)) !== line(previous.end) ||
            line(start) !== line(member.end);
          if (needsSpace && !/\n[ \t]*\r?\n/.test(text.slice(previous.end, start))) {
            violations.push(line(start) + 1);
          }
        }
        previous = member;
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(file);
  return violations;
}

if (import.meta.main) {
  const files = globSync(['apps/**/*.ts', 'packages/**/*.ts', 'scripts/**/*.mts'], {
    exclude: ['**/node_modules/**', '**/dist/**', '**/.angular/**'],
  });
  for (const path of files) {
    for (const line of missingBlankLines(path, readFileSync(path, 'utf8'))) {
      console.error(`${path}:${line} Add a blank line next to the multiline class member.`);
      process.exitCode = 1;
    }
  }
}
