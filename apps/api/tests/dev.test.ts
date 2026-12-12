import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

test('API development watcher restarts after nested source changes and preserves the last valid build on errors', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'threadline-dev-test-'));
  const write = (file: string, content: string) => writeFileSync(join(directory, file), content);
  for (const folder of ['src/nested', 'scripts', 'node_modules']) mkdirSync(join(directory, folder), { recursive: true });
  const require = createRequire(import.meta.url);
  symlinkSync(dirname(require.resolve('typescript/package.json')), join(directory, 'node_modules/typescript'), 'junction');
  write('package.json', '{"type":"module"}');
  write('tsconfig.json', JSON.stringify({
    compilerOptions: { target: 'ES2024', module: 'NodeNext', strict: true, types: [], rootDir: '.', outDir: 'dist' },
    include: ['src/**/*.ts'],
  }));
  write('src/server.ts', "import { version } from './nested/version.js'; console.log(version); setInterval(() => {}, 1000);");
  write('src/nested/version.ts', "export const version: string = 'watch-fixture-one';");
  copyFileSync(new URL('../../scripts/dev.mjs', import.meta.url), join(directory, 'scripts/dev.mjs'));

  const child = spawn(process.execPath, ['scripts/dev.mjs'], { cwd: directory, stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = once(child, 'close');
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await closed;
    rmSync(directory, { recursive: true, force: true });
  });
  async function expectOutput(marker: string) {
    const deadline = Date.now() + 8000;
    while (!output.includes(marker) && Date.now() < deadline && child.exitCode === null) await delay(40);
    assert.ok(output.includes(marker), output);
  }

  await expectOutput('watch-fixture-one');
  write('src/nested/version.ts', 'export const version: string = 100;');
  await expectOutput('error TS2322');
  assert.match(readFileSync(join(directory, 'dist/src/nested/version.js'), 'utf8'), /watch-fixture-one/);
  write('src/nested/version.ts', "export const version: string = 'watch-fixture-two';");
  await expectOutput('watch-fixture-two');
  assert.equal(child.exitCode, null);
});
