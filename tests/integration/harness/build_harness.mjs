// Builds the QA harness bundle: real desktop/plugin.js + React/ReactDOM from the
// local Hermes Desktop node_modules + the stub SDK. Run with node if a Hermes
// Desktop checkout with node_modules is present (optional, never part of CI).
//
//   node tests/integration/harness/build_harness.mjs
//
// Env:
//   KOVAX_HERMES_DESKTOP   path to hermes-agent/apps/desktop (node_modules parent)
//   KOVAX_HARNESS_OUT      output bundle path (default harness/dist/harness.bundle.js)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');

function findDesktopDir() {
  const candidates = [];
  if (process.env.KOVAX_HERMES_DESKTOP) candidates.push(process.env.KOVAX_HERMES_DESKTOP);
  candidates.push(path.join(process.env.LOCALAPPDATA || '', 'hermes', 'hermes-agent', 'apps', 'desktop'));
  candidates.push(path.join(process.env.HOME || process.env.USERPROFILE || '', 'AppData', 'Local', 'hermes', 'hermes-agent', 'apps', 'desktop'));
  candidates.push(path.join(HERE, 'node_modules'));
  for (const c of candidates) {
    if (c && fs.existsSync(path.join(c, 'node_modules', 'esbuild')) && fs.existsSync(path.join(c, 'node_modules', 'react'))) return c;
  }
  return null;
}

const desktop = findDesktopDir();
if (!desktop) {
  console.error('harness build skipped: could not find node_modules with esbuild/react (set KOVAX_HERMES_DESKTOP)');
  process.exit(2);
}
const nm = path.join(desktop, 'node_modules');
const require = createRequire(path.join(desktop, 'package.json'));
const esbuild = require('esbuild');

const outfile = process.env.KOVAX_HARNESS_OUT || path.join(HERE, 'dist', 'harness.bundle.js');
fs.mkdirSync(path.dirname(outfile), { recursive: true });
await esbuild.build({
  entryPoints: [path.join(HERE, 'entry.js')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['chrome120'],
  outfile,
  alias: { '@hermes/plugin-sdk': path.join(HERE, 'stub-sdk.js') },
  nodePaths: [nm],
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  logLevel: 'info'
});
const size = fs.statSync(outfile).size;
console.log('built', path.relative(ROOT, outfile), size, 'bytes (react from', nm + ')');
