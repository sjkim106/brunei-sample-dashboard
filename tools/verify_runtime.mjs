import assert from 'node:assert/strict';
import {readFile, readdir, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {appRoutes, handleRequest} from '../server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const entries = await readdir(root);
const sourceFiles = entries.filter(name => /\.(?:html|js|css)$/.test(name));
const scriptFiles = entries.filter(name => /\.(?:js|mjs)$/.test(name));
for (const name of await readdir(path.join(root, 'tools'))) {
  if (/\.(?:cjs|mjs)$/.test(name)) scriptFiles.push('tools/' + name);
}
for (const name of scriptFiles) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, name)], {encoding:'utf8'});
  assert.equal(result.status, 0, `${name}: ${result.stderr || result.error?.message || 'syntax check failed'}`);
}

const references = new Set();
function addReference(value, filename) {
  if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) return;
  const clean = value.split(/[?#]/, 1)[0];
  if (!clean || clean.endsWith('/')) return;
  const relative = clean.startsWith('/') ? clean.slice(1) : path.posix.join(path.posix.dirname(filename), clean);
  if (appRoutes.has(relative)) return;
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
  for (const match of source.matchAll(/["'`](assets\/[^"'`<>$\s]+)["'`]/g)) addReference(match[1], filename);
}
for (const relative of references) {
  assert.ok((await stat(path.join(root, relative))).isFile(), `Missing source asset: ${relative}`);
}
const router = await readFile(path.join(root, 'router.js'), 'utf8');
const routeList = router.match(/const appRouteNames = new Set\(\[([^\]]+)\]\)/);
assert.ok(routeList, 'Client route registry is present');
const clientRoutes = [...routeList[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
assert.deepEqual([...appRoutes].sort(), clientRoutes.sort(), 'Server and browser routes agree');
console.log(`Source validation passed: ${scriptFiles.length} scripts, ${references.size} local asset references, ${appRoutes.size} routes.`);

if (!process.argv.includes('--assets-only')) {
  let requestCount = 0;
  async function request(url, method = 'GET') {
    requestCount++;
    const response = {status:null, headers:{}, body:Buffer.alloc(0)};
    await handleRequest({url, method}, {
      writeHead(status, headers) { response.status = status; response.headers = headers; return this; },
      end(body) { response.body = body === undefined ? Buffer.alloc(0) : Buffer.from(body); return this; }
    });
    assert.ok(response.status, `${method} ${url}: response completed`);
    return response;
  }
  const shell = await readFile(path.join(root, 'index.html'));
  for (const route of ['', ...appRoutes]) {
    for (const suffix of ['', '?case=NDMC-HIST-WIND-20240830&report=NDMC-WIND-20240830-R001']) {
      const response = await request('/' + route + suffix);
      assert.equal(response.status, 200, `Registered path: /${route}${suffix}`);
      assert.deepEqual(response.body, shell);
      assert.match(response.headers['Content-Type'], /^text\/html/);
    }
    if (route) assert.equal((await request('/' + route + '/')).status, 200);
  }
  for (const [url, type] of [
    ['/app.js','text/javascript'], ['/styles.css','text/css'],
    ['/assets/admin-mukims.geojson','application/geo+json'],
    ['/assets/disaster-history.json','application/json'], ['/windy-map-frame.html','text/html']
  ]) {
    const response = await request(url);
    assert.equal(response.status, 200, url);
    assert.ok(response.headers['Content-Type'].startsWith(type), `${url}: MIME type`);
    assert.equal(response.headers['Content-Length'], response.body.length);
    const head = await request(url, 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body.length, 0);
    assert.equal(head.headers['Content-Length'], response.body.length);
  }
  for (const url of ['/missing','/assets/missing.js','/missing.js','/.git/config','/.env','/server.mjs','/package.json','/package-lock.json','/tools/verify_event_reports.cjs','/README.md','/docs/index.html','/assets/.hidden','/assets/']) {
    assert.equal((await request(url)).status, 404, `${url}: excluded or missing resource`);
    assert.equal((await request(url, 'HEAD')).body.length, 0, `${url}: HEAD has no body`);
  }
  for (const url of ['/../README.md','/assets/../app.js','/%2e%2e/README.md','/assets/%2e%2e%2fapp.js','/assets/./vendor/leaflet/leaflet.js']) {
    assert.equal((await request(url)).status, 403, `${url}: traversal blocked`);
  }
  for (const url of ['/%E0%A4%A','/assets%5c..%5cREADME.md','/assets/%00file']) {
    assert.equal((await request(url)).status, 400, `${url}: malformed path rejected`);
  }
  const post = await request('/disaster', 'POST');
  assert.equal(post.status, 405);
  assert.equal(post.headers.Allow, 'GET, HEAD');
  const runtime = await request('/runtime-config.json');
  assert.equal(runtime.status, 200);
  assert.match(runtime.headers['Content-Type'], /^application\/json/);
  const config = JSON.parse(runtime.body);
  assert.deepEqual(Object.keys(config).sort(), ['documents', 'windyConfigured']);
  const expectedDocuments = [];
  for (const id of ['NDMC-01','NDMC-02','NDMC-03','NDMC-04','CFE-2022']) {
    if (await stat(path.join(root, 'assets/ndmc-documents/' + id + '.pdf')).then(item => item.isFile()).catch(() => false)) expectedDocuments.push(id);
  }
  assert.deepEqual(config.documents, expectedDocuments);
  assert.equal(config.windyConfigured, await stat(path.join(root, 'windy.local.json')).then(item => item.isFile()).catch(() => false));
  const runtimeHead = await request('/runtime-config.json', 'HEAD');
  assert.equal(runtimeHead.status, 200);
  assert.equal(runtimeHead.body.length, 0);
  const windy = await request('/windy.local.json');
  assert.equal(windy.status, 200);
  if (!config.windyConfigured) assert.deepEqual(JSON.parse(windy.body), {apiKey:''});
  console.log(`Runtime validation passed: ${requestCount} requests, routes, MIME types, HEAD, 404s, excluded files, traversal and optional configuration.`);
}
