import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));
const styleProps = new Set(['style', 'contentContainerStyle', 'imageStyle', 'contentStyle']);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith('.tsx') ? [path] : [];
  });
}

function containsInlineStyle(node: ts.Node): boolean {
  return ts.isObjectLiteralExpression(node)
    || ts.isArrowFunction(node)
    || ts.isFunctionExpression(node)
    || ts.forEachChild(node, child => containsInlineStyle(child) || undefined) === true;
}

test('admin JSX and navigation options use named styles', () => {
  const violations: string[] = [];

  for (const path of sourceFiles(sourceRoot)) {
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);

    function visit(node: ts.Node) {
      const initializer = ts.isJsxAttribute(node) && node.initializer && ts.isJsxExpression(node.initializer)
        ? node.initializer.expression
        : ts.isPropertyAssignment(node) && node.name.getText(source) === 'contentStyle'
          ? node.initializer
          : undefined;

      if (initializer && (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node))
        && styleProps.has(node.name.getText(source)) && containsInlineStyle(initializer)) {
        const { line } = source.getLineAndCharacterOfPosition(initializer.getStart(source));
        violations.push(relative(sourceRoot, path) + ':' + (line + 1));
      }
      ts.forEachChild(node, visit);
    }

    visit(source);
  }

  assert.deepEqual(violations, []);
});
