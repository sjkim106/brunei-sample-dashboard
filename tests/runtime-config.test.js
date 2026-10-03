import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRuntimeServices, documentIds } from '../src/server/runtime-config.js';

async function fixture(t, env = { NODE_ENV: 'development' }) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'brunei-runtime-test-'));
  const documents = path.join(root, 'assets/ndmc-documents');
  await mkdir(documents, { recursive: true });
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, documents, env, services: createRuntimeServices({ root, env }) };
}

function uncached(response, type) {
  assert.match(response.headers.get('cache-control'), /(?:^|[,\s])no-store(?:$|[,\s])/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(response.headers.get('content-type').startsWith(type));
}

test('clean checkout returns no documents and an empty optional Windy key', async t => {
  const { services } = await fixture(t);
  assert.deepEqual(await services.runtimeConfig(), { documents: [], windyConfigured: false });
  const config = await services.runtimeResponse();
  uncached(config, 'application/json');
  assert.deepEqual(await config.json(), { documents: [], windyConfigured: false });
  const windy = await services.windyResponse();
  uncached(windy, 'application/json');
  assert.deepEqual(await windy.json(), { apiKey: '' });
});

test('development lists only existing regular allowlisted PDFs in fixed ID order', async t => {
  const { documents, services } = await fixture(t);
  for (const id of documentIds) await writeFile(path.join(documents, `${id}.pdf`), `%PDF-1.4\n${id}\n`);
  await writeFile(path.join(documents, 'not-registered.pdf'), '%PDF-1.4\nprivate');
  assert.deepEqual((await services.runtimeConfig()).documents, [...documentIds]);
  await rm(path.join(documents, 'NDMC-02.pdf'));
  await mkdir(path.join(documents, 'NDMC-02.pdf'));
  assert.deepEqual((await services.runtimeConfig()).documents, documentIds.filter(id => id !== 'NDMC-02'));
});

test('production ignores local PDFs and local Windy config even when present', async t => {
  const { root, documents, services } = await fixture(t, { NODE_ENV: 'production' });
  await writeFile(path.join(root, 'windy.local.json'), JSON.stringify({ apiKey: 'local-test-key' }));
  for (const id of documentIds) await writeFile(path.join(documents, `${id}.pdf`), '%PDF-1.4\nlocal only');
  assert.deepEqual(await services.runtimeConfig(), { documents: [], windyConfigured: false });
  assert.deepEqual(await services.windyConfig(), { apiKey: '' });
  for (const id of documentIds) {
    const response = await services.documentResponse(`${id}.pdf`);
    assert.equal(response.status, 404);
    uncached(response, 'text/plain');
    assert.ok(!(await response.text()).includes('local only'));
  }
});

test('Windy environment key wins and only the browser apiKey is returned', async t => {
  const { root, env, services } = await fixture(t, { NODE_ENV: 'development', WINDY_MAP_API_KEY: '  environment-test-key  ' });
  await writeFile(path.join(root, 'windy.local.json'), JSON.stringify({ apiKey: 'local-test-key', secret: 'never-return-this', path: '/private/source' }));
  assert.deepEqual(await services.windyConfig(), { apiKey: 'environment-test-key' });
  assert.deepEqual(await services.runtimeConfig(), { documents: [], windyConfigured: true });
  env.NODE_ENV = 'production';
  assert.deepEqual(await services.windyConfig(), { apiKey: 'environment-test-key' });
  assert.deepEqual(await services.runtimeConfig(), { documents: [], windyConfigured: true });
});

test('development optional config rejects malformed and non-string keys', async t => {
  const { root, services } = await fixture(t);
  for (const source of ['not json', 'null', '[]', '{}', '{"apiKey":42}', '{"apiKey":"  "}']) {
    await writeFile(path.join(root, 'windy.local.json'), source);
    assert.deepEqual(await services.windyConfig(), { apiKey: '' });
    assert.equal((await services.runtimeConfig()).windyConfigured, false);
  }
  await writeFile(path.join(root, 'windy.local.json'), '{"apiKey":" local-test-key ","privateField":"omitted"}');
  assert.deepEqual(await services.windyConfig(), { apiKey: 'local-test-key' });
  assert.equal((await services.runtimeConfig()).windyConfigured, true);
});

test('availability is refreshed after local files change', async t => {
  const { root, documents, services } = await fixture(t);
  assert.deepEqual(await services.runtimeConfig(), { documents: [], windyConfigured: false });
  await writeFile(path.join(documents, 'NDMC-01.pdf'), '%PDF-1.4\nnew');
  await writeFile(path.join(root, 'windy.local.json'), '{"apiKey":"local-test-key"}');
  assert.deepEqual(await services.runtimeConfig(), { documents: ['NDMC-01'], windyConfigured: true });
  await rm(path.join(documents, 'NDMC-01.pdf'));
  await rm(path.join(root, 'windy.local.json'));
  assert.deepEqual(await services.runtimeConfig(), { documents: [], windyConfigured: false });
});

test('development PDF GET and HEAD have equal metadata and HEAD has no body', async t => {
  const { documents, services } = await fixture(t);
  const original = Buffer.from('%PDF-1.4\nsource fixture\n');
  await writeFile(path.join(documents, 'NDMC-01.pdf'), original);
  const get = await services.documentResponse('NDMC-01.pdf');
  const head = await services.documentResponse('NDMC-01.pdf', 'HEAD');
  assert.equal(get.status, 200);
  assert.equal(head.status, 200);
  uncached(get, 'application/pdf');
  assert.equal(get.headers.get('content-disposition'), 'inline; filename="NDMC-01.pdf"');
  assert.equal(get.headers.get('content-length'), String(original.length));
  assert.deepEqual([...head.headers], [...get.headers]);
  assert.deepEqual(Buffer.from(await get.arrayBuffer()), original);
  assert.equal((await head.arrayBuffer()).byteLength, 0);
});

test('JSON and missing PDF HEAD responses retain GET metadata without bodies', async t => {
  const { services } = await fixture(t);
  for (const invoke of [method => services.runtimeResponse(method), method => services.windyResponse(method), method => services.documentResponse('NDMC-01.pdf', method)]) {
    const get = await invoke('GET');
    const head = await invoke('HEAD');
    assert.equal(head.status, get.status);
    assert.deepEqual([...head.headers], [...get.headers]);
    assert.equal(Number(head.headers.get('content-length')), (await get.arrayBuffer()).byteLength);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
  }
});

test('unregistered, traversal, encoded, and malformed document names return 404', async t => {
  const { documents, services } = await fixture(t);
  await writeFile(path.join(documents, 'NDMC-01.pdf'), '%PDF-1.4\nvalid');
  for (const filename of ['other.pdf', 'README.md', '../NDMC-01.pdf', '..\\NDMC-01.pdf', '/NDMC-01.pdf', '%2e%2e%2fNDMC-01.pdf', 'NDMC-01.pdf/..', 'NDMC-01.pdf?x=1', 'NDMC-01.PDF', 'NDMC-01.pdf\0', '', undefined]) {
    const response = await services.documentResponse(filename);
    assert.equal(response.status, 404, String(filename));
    assert.ok(!(await response.text()).includes('valid'));
  }
});

test('PDF symlinks cannot escape the document directory or project root', async t => {
  const { root, documents, services } = await fixture(t);
  const elsewhere = path.join(root, 'elsewhere.pdf');
  await writeFile(elsewhere, '%PDF-1.4\nnot a source document');
  await symlink(elsewhere, path.join(documents, 'NDMC-01.pdf'));
  assert.deepEqual((await services.runtimeConfig()).documents, []);
  assert.equal((await services.documentResponse('NDMC-01.pdf')).status, 404);
  const external = await mkdtemp(path.join(os.tmpdir(), 'brunei-outside-test-'));
  t.after(() => rm(external, { recursive: true, force: true }));
  await writeFile(path.join(external, 'NDMC-02.pdf'), '%PDF-1.4\nexternal');
  await rm(documents, { recursive: true });
  await symlink(external, documents);
  assert.deepEqual((await services.runtimeConfig()).documents, []);
  assert.equal((await services.documentResponse('NDMC-02.pdf')).status, 404);
});

test('local config symlinks outside the project are ignored', async t => {
  const { root, services } = await fixture(t);
  const external = await mkdtemp(path.join(os.tmpdir(), 'brunei-key-outside-test-'));
  t.after(() => rm(external, { recursive: true, force: true }));
  const filename = path.join(external, 'key.json');
  await writeFile(filename, '{"apiKey":"external-test-key"}');
  await symlink(filename, path.join(root, 'windy.local.json'));
  assert.deepEqual(await services.windyConfig(), { apiKey: '' });
});

test('unrecognized environment does not enable development file access', async t => {
  const { root, documents, services } = await fixture(t, {});
  await writeFile(path.join(root, 'windy.local.json'), '{"apiKey":"local-test-key"}');
  await writeFile(path.join(documents, 'NDMC-01.pdf'), '%PDF-1.4\nprivate');
  assert.deepEqual(await services.runtimeConfig(), { documents: [], windyConfigured: false });
  assert.equal((await services.documentResponse('NDMC-01.pdf')).status, 404);
});

test('unsupported methods are rejected before serving configuration or originals', async t => {
  const { services } = await fixture(t, { NODE_ENV: 'production', WINDY_MAP_API_KEY: 'environment-test-key' });
  for (const response of await Promise.all([services.runtimeResponse('POST'), services.windyResponse('PUT'), services.documentResponse('NDMC-01.pdf', 'DELETE')])) {
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
    assert.ok(!(await response.text()).includes('environment-test-key'));
  }
});

test('Next handlers are dynamic Node GET/HEAD routes', async () => {
  for (const relative of ['../src/app/runtime-config.json/route.js', '../src/app/windy.local.json/route.js', '../src/app/assets/ndmc-documents/[file]/route.js']) {
    const handler = await import(relative);
    assert.equal(handler.runtime, 'nodejs');
    assert.equal(handler.dynamic, 'force-dynamic');
    assert.equal(handler.revalidate, 0);
    assert.equal(typeof handler.GET, 'function');
    assert.equal(typeof handler.HEAD, 'function');
  }
});
