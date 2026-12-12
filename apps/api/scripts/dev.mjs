import { spawn } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const tsc = require.resolve('typescript/bin/tsc');
let polling;
let compiler;
let server;
let timer;
let busy = false;
let dirty = false;
let stopping = false;

function start(args) {
  const child = spawn(process.execPath, args, { stdio: 'inherit' });
  child.once('error', (error) => console.error('Could not start the development process:', error.code ?? error.name));
  return child;
}

function close(child, terminate = false) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve(child?.exitCode);
  return new Promise((resolve) => {
    child.once('close', resolve);
    if (terminate) child.kill('SIGTERM');
  });
}

function schedule() {
  if (stopping) return;
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(() => void rebuild(), 180);
}

async function rebuild() {
  if (stopping || busy) return;
  busy = true;
  dirty = false;

  try {
    compiler = start([tsc, '--noEmitOnError']);
    const result = await close(compiler);
    compiler = undefined;
    if (result === 0 && !stopping && !dirty) {
      await close(server, true);
      if (!stopping && !dirty) {
        server = start(['--env-file-if-exists=.env', 'dist/src/server.js']);
      }
    }
  } finally {
    busy = false;
    if (dirty && !stopping) schedule();
  }
}

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  clearTimeout(timer);
  clearInterval(polling);
  if (compiler?.exitCode === null) compiler.kill('SIGTERM');
  if (server?.exitCode === null) server.kill('SIGTERM');
}

function snapshot() {
  const files = readdirSync('src', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  return [...files.sort(), 'tsconfig.json', '.env'].map((file) => {
    const stat = statSync(file, { bigint: true, throwIfNoEntry: false });
    return stat ? [file, String(stat.mtimeNs), String(stat.size)] : [file];
  }).join('\n');
}

try {
  let previous = snapshot();
  // Poll just the API source tree so this also works on mounted volumes and with low watcher limits.
  polling = setInterval(() => {
    try {
      const next = snapshot();
      if (next !== previous) {
        previous = next;
        schedule();
      }
    } catch (error) {
      console.error('Could not check API sources:', error.code ?? error.name);
      stop(1);
    }
  }, 350);
  process.once('SIGINT', () => stop(130));
  process.once('SIGTERM', () => stop(143));
  console.log('Watching API sources for changes.');
  void rebuild();
} catch (error) {
  console.error('Could not watch API sources:', error.code ?? error.name);
  stop(1);
}
