import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { appRouteNames } from '../src/routes.js';
import { domainSources, frameSources } from './runtime-manifest.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const retiredFiles = new Set([
  'index.html', 'server.mjs', 'vite.config.js', 'src/main.jsx',
  'tools/capture_mockups.py', 'tools/verify_operations.py',
]);
const sourceFiles = [];
const scriptFiles = [];
async function collect(directory = '') {
  for (const entry of await readdir(path.join(root, directory), { withFileTypes: true })) {
    const filename = path.posix.join(directory, entry.name);
    assert.ok(!retiredFiles.has(filename), `Retired pre-Next entry point or tool: ${filename}`);
    if (filename === 'src/runtime/generated-engine.js') continue;
    if (entry.isDirectory()) {
      if (directory.startsWith('src') || filename === 'src' || filename === 'tools') await collect(filename);
      continue;
    }
    if (!entry.isFile()) continue;
    if (/\.(?:html|jsx?|css)$/.test(filename) && !filename.startsWith('tools/')) sourceFiles.push(filename);
    if (/\.(?:js|mjs|cjs)$/.test(filename)) scriptFiles.push(filename);
  }
}
await collect();
for (const filename of new Set([...domainSources, ...frameSources, 'src/runtime/engine-head.js.txt', 'src/runtime/engine-tail.js.txt'])) {
  assert.ok((await stat(path.join(root, filename))).isFile(), `Missing runtime source: ${filename}`);
}
for (const filename of scriptFiles) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, filename)], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${filename}: ${result.stderr || result.error?.message || 'syntax check failed'}`);
}

const routes = new Set(appRouteNames);
assert.equal(routes.size, appRouteNames.length, 'Next route registry has no duplicates');
assert.ok(appRouteNames.every(name => /^[a-z][a-z0-9-]*$/.test(name)), 'Screen paths are single segments');
const router = await readFile(path.join(root, 'router.js'), 'utf8');
const routeList = router.match(/const\s+appRouteNames\s*=\s*new Set\(\[([^\]]+)\]\)/);
assert.ok(routeList, 'Domain route registry is present');
const clientRoutes = [...routeList[1].matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]);
assert.deepEqual([...routes].sort(), clientRoutes.sort(), 'Next and domain browser routes agree');
const nextPage = await readFile(path.join(root, 'src/app/(dashboard)/[[...path]]/page.jsx'), 'utf8');
assert.match(nextPage, /import\s*\{\s*appRouteNames\s*\}\s*from\s*['"]\.\.\/\.\.\/\.\.\/routes\.js['"]/, 'Next screen handler uses the shared route registry');

const references = new Set();
const dynamicResources = new Set(['runtime-config.json', 'windy.local.json']);
function addReference(value, filename, webRoot = false) {
  if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) return;
  const clean = value.split(/[?#]/, 1)[0];
  if (!clean || clean.endsWith('/') || clean.includes('${')) return;
  const relative = clean.startsWith('/') || webRoot ? clean.replace(/^\//, '') : path.posix.join(path.posix.dirname(filename), clean);
  if (routes.has(relative) || dynamicResources.has(relative) || !path.posix.extname(relative)) return;
  if (/^assets\/ndmc-documents\/[^/]+\.pdf$/i.test(relative)) return;
  references.add(relative);
}
for (const filename of sourceFiles) {
  const source = await readFile(path.join(root, filename), 'utf8');
  if (filename.endsWith('.html')) {
    for (const match of source.matchAll(/(?:src|href)=["']([^"']+)["']/g)) addReference(match[1], filename);
  }
  if (filename.endsWith('.css')) {
    for (const match of source.matchAll(/url\(\s*["']?([^\s)"']+)["']?\s*\)/g)) addReference(match[1], filename);
  }
  for (const match of source.matchAll(/["'`](\/?assets\/[^"'`<>$\s]+)["'`]/g)) addReference(match[1], filename, true);
}
for (const relative of references) {
  assert.ok((await stat(path.join(root, relative))).isFile(), `Missing source asset: ${relative}`);
}
let datasetCount = 0;
for (const entry of await readdir(path.join(root, 'assets'), { withFileTypes: true })) {
  if (!entry.isFile() || !/\.(?:json|geojson)$/.test(entry.name)) continue;
  const data = JSON.parse(await readFile(path.join(root, 'assets', entry.name), 'utf8'));
  if (entry.name.endsWith('.geojson')) {
    assert.equal(data.type, 'FeatureCollection', `${entry.name}: GeoJSON collection`);
    assert.ok(Array.isArray(data.features), `${entry.name}: features array`);
  }
  datasetCount++;
}
console.log(`Next source validation passed: ${scriptFiles.length} scripts, ${references.size} local assets, ${datasetCount} datasets, ${routes.size} shared routes.`);
console.log('Static checks only. HTTP routes are checked separately against a running Next.js server; configuration handlers have node:test coverage.');
