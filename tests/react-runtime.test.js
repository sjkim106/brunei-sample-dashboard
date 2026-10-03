import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import crypto from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import parse, { attributesToProps, domToReact, htmlToDOM } from 'html-react-parser';
import serialize from 'dom-serializer';
import { build, transform } from 'esbuild';
import { generateRuntimeSource } from '../tools/build-runtime.mjs';
import { reportState } from '../src/data/event-repository.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const routes = ['overview', 'water', 'water-analysis', 'water-assets', 'disaster', 'disaster-history',
  'river', 'history', 'weather', 'events', 'incident', 'tasks', 'insights', 'plans', 'sop', 'data'];
const identity = value => value;
const translate = value => `EN:${value}`;

// Use the production generator so source ordering, wrapping and listener rewrites
// stay identical to the module consumed by Next.js.
const runtimeSource = await generateRuntimeSource();
const factoryScript = new vm.Script(runtimeSource.replace('export function createDashboardEngine', 'function createDashboardEngine'), {
  filename: 'generated-domain-runtime.js',
});

function eventTarget() {
  const listeners = new Set();
  return {
    listeners,
    addEventListener(type, callback, options) { listeners.add({ type, callback, options }); },
    removeEventListener(type, callback, options) {
      for (const entry of listeners) {
        if (entry.type === type && entry.callback === callback && entry.options === options) listeners.delete(entry);
      }
    },
  };
}

function element() {
  const classes = new Set();
  return {
    ...eventTarget(), dataset: {}, style: {}, isConnected: true,
    classList: { add: value => classes.add(value), remove: value => classes.delete(value),
      toggle(value, enabled) { const next = enabled ?? !classes.has(value); if (next) classes.add(value); else classes.delete(value); return next; } },
    getAttribute() { return null; }, setAttribute() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    close() {}, showModal() {}, append() {}, remove() {}, focus() {},
  };
}

const fixtureFiles = new Map();
async function loadFixture(url) {
  if (!fixtureFiles.has(url)) fixtureFiles.set(url, readFile(path.join(root, url), 'utf8'));
  return JSON.parse(await fixtureFiles.get(url));
}

function createRuntime() {
  const snapshots = [], requests = [], timers = new Map(), intervals = new Map(), frames = new Map(), observers = [];
  let nextId = 0;
  const nodes = new Map(['dialog', 'sidebar', 'content', 'toast'].map(id => [id, element()]));
  const document = { ...eventTarget(), body: element(), documentElement: element(), visibilityState: 'visible',
    querySelector: selector => nodes.get(selector.replace(/^#/, '')) || null,
    querySelectorAll: () => [], getElementById: id => nodes.get(id) || null, createElement: element };
  const location = { pathname: '/events', search: '', hash: '', origin: 'http://runtime.test', href: 'http://runtime.test/events' };
  const history = { state: null,
    replaceState(state, _title, target) {
      this.state = state;
      const url = new URL(target, location.origin);
      Object.assign(location, { pathname: url.pathname, search: url.search, hash: url.hash, href: url.href });
    },
    pushState(...args) { this.replaceState(...args); },
  };
  const schedule = (store, callback) => { const id = ++nextId; store.set(id, callback); return id; };
  const window = { ...eventTarget(), document, location, history, innerWidth: 1200, scrollTo() {},
    setTimeout: callback => schedule(timers, callback), clearTimeout: id => timers.delete(id),
    setInterval: callback => schedule(intervals, callback), clearInterval: id => intervals.delete(id),
    requestAnimationFrame: callback => schedule(frames, callback), cancelAnimationFrame: id => frames.delete(id) };
  const storage = new Map();
  const context = vm.createContext({
    window, document, location, console, URL, URLSearchParams, crypto, innerWidth: 1200, innerHeight: 900,
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    ResizeObserver: class {
      constructor() { this.disconnected = false; observers.push(this); }
      observe() {} unobserve() {} disconnect() { this.disconnected = true; }
    },
    matchMedia: () => ({ matches: false, ...eventTarget() }),
    // GIS callbacks and weather refreshes belong to browser verification. Queue
    // them without executing external APIs or requiring a canvas in this suite.
    queueMicrotask() {}, performance, structuredClone, Blob,
    fetch: async input => {
      const url = String(input);
      requests.push(url);
      if (url === 'runtime-config.json') return { ok: true, json: async () => ({ documents: [], windyConfigured: false }) };
      assert.ok(url.startsWith('assets/') && !url.includes('..'), 'Only local fixture requests are allowed.');
      return { ok: true, json: () => loadFixture(url) };
    },
    environment: { leaflet: { Util: { cancelAnimFrame() {} }, Layer: { extend: () => class {} } }, reportState,
      commit: snapshot => snapshots.push(snapshot) },
  });
  factoryScript.runInContext(context);
  const engine = vm.runInContext('createDashboardEngine(environment)', context);
  return { engine, snapshots, requests, document, window, location, timers, intervals, frames, observers };
}

// Compile the production JSX with esbuild. Only imports are injected;
// React, the HTML parser and DOM serialization remain the production packages.
async function componentFactory(relativePath, name, dependencies) {
  const filename = path.join(root, relativePath);
  const source = (await readFile(filename, 'utf8')).replace(/^import .*;\s*$/gm, '').replace('export default function', 'function');
  const result = await transform(source, { sourcefile: filename, loader: 'jsx', jsx: 'transform', format: 'esm', target: 'es2022' });
  assert.equal(result.warnings?.length || 0, 0, `${name} should compile without warnings.`);
  return new Function(...dependencies, `${result.code}\nreturn ${name};`);
}
const eventFactory = await componentFactory('src/features/events/EventRegister.jsx', 'EventRegister', ['React']);
const reportFactory = await componentFactory('src/features/events/ReportTable.jsx', 'ReportTable', ['React']);
const htmlFactory = await componentFactory('src/components/HtmlView.jsx', 'HtmlView',
  ['React', 'parse', 'attributesToProps', 'domToReact', 'serialize', 'ReportTable', 'usePreferences', 'location']);
const EventRegister = eventFactory(React), ReportTable = reportFactory(React);
function htmlView(t = identity, location = { search: '' }) {
  return htmlFactory(React, parse, attributesToProps, domToReact, serialize, ReportTable, () => ({ t }), location);
}

function elements(node, found = []) {
  if (!node || typeof node !== 'object') return found;
  if (Array.isArray(node)) { node.forEach(child => elements(child, found)); return found; }
  if (typeof node.type === 'function') return elements(node.type(node.props), found);
  found.push(node);
  React.Children.forEach(node.props?.children, child => elements(child, found));
  return found;
}
function domNodes(nodes, predicate) {
  return nodes.flatMap(node => [...(predicate(node) ? [node] : []), ...domNodes(node.children || [], predicate)]);
}
function domText(node) { return node.type === 'text' ? node.data : (node.children || []).map(domText).join(''); }
function render(Component, props) { return renderToStaticMarkup(React.createElement(Component, props)); }

test('generated runtime can be evaluated without browser globals before client initialization', () => {
  const serverContext = vm.createContext({});
  factoryScript.runInContext(serverContext);
  assert.equal(typeof serverContext.createDashboardEngine, 'function');
  assert.equal(serverContext.window, undefined);
  assert.equal(serverContext.document, undefined);
});

test('Next client boundary defers browser-only App dependencies during server rendering', async () => {
  const result = await build({
    entryPoints: [path.join(root, 'src/components/DashboardClient.jsx')],
    bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
    jsx: 'transform', target: 'es2022', logLevel: 'silent',
    plugins: [{
      name: 'generated-runtime-test-input',
      setup(builder) {
        // Tests work on a clean checkout without writing a generated artifact.
        builder.onResolve({ filter: /generated-engine\.js$/ }, args => ({ path: args.path, namespace: 'generated-runtime' }));
        builder.onLoad({ filter: /.*/, namespace: 'generated-runtime' }, () => ({ contents: runtimeSource, loader: 'js' }));
      },
    }],
  });
  assert.equal(result.warnings.length, 0);
  const boundaryCalls = [], module = { exports: {} };
  const serverContext = vm.createContext({
    module, exports: module.exports, React,
    require(specifier) {
      if (specifier === 'react') return React;
      if (specifier === 'next/dynamic') return (loader, options) => {
        boundaryCalls.push({ loader, options });
        assert.equal(options.ssr, false, 'The map dashboard must not execute during server rendering.');
        return options.loading;
      };
      throw new Error(`Browser-only dependency imported eagerly by server: ${specifier}`);
    },
  });
  vm.runInContext(result.outputFiles[0].text, serverContext, { filename: 'dashboard-client-server-test.cjs' });
  assert.equal(boundaryCalls.length, 1);
  assert.equal(typeof boundaryCalls[0].loader, 'function');
  const markup = render(module.exports.default, {});
  assert.match(markup, /role="status"/);
  assert.equal(serverContext.window, undefined);
  assert.equal(serverContext.document, undefined);
});

test('real fixtures initialize the factory and all 16 routes render through React', async t => {
  const warnings = [];
  t.mock.method(console, 'error', (...args) => warnings.push(args.map(String).join(' ')));
  const runtime = createRuntime();
  t.after(() => runtime.engine.dispose());
  assert.equal(runtime.requests.length, 0, 'Creating the factory must not start the legacy boot IIFE.');
  await runtime.engine.initialize();
  const model = runtime.engine.readModel();
  assert.equal(model.events.filter(row => row.historical).length, 17);
  assert.equal(model.events.filter(row => !row.historical).length, 5);
  assert.equal(model.reports.length, 82);
  assert.equal(model.events.filter(row => row.historical).reduce((sum, row) => sum + (row.raw.actions?.length || 0), 0), 45);
  assert.equal(model.assets.length, 4640);
  assert.equal(runtime.engine.mukims.length, 39);
  const HtmlView = htmlView(identity, runtime.location);
  for (const route of routes) {
    runtime.engine.patchState({ route });
    const snapshot = runtime.snapshots.at(-1);
    assert.equal(snapshot.route, route);
    assert.ok(snapshot.html.length > 0, `${route} must have a rendered template.`);
    const markup = ['events', 'disaster-history'].includes(route)
      ? render(EventRegister, { engine: runtime.engine, t: identity, HtmlView })
      : render(HtmlView, { html: snapshot.html, engine: runtime.engine });
    assert.ok(markup.length > 0, `${route} must produce React elements.`);
  }
  assert.deepEqual(warnings, [], 'All routes must render without React warnings.');
});

test('native engine model retains regional counts, taxonomy and report deep links', async t => {
  const { engine, location } = createRuntime();
  t.after(() => engine.dispose());
  await engine.initialize();
  engine.patchState({ opsDomain: '재난', opsStatus: '기존 이력' });
  const model = engine.getEventRegisterModel();
  assert.equal(model.rows.length, 17);
  assert.ok(model.scopeRows.length >= model.rows.length);
  assert.ok(model.rows.every(row => Object.hasOwn(row, 'mukimId') && Object.hasOwn(row, 'lastAction')));
  assert.ok(engine.getTypeOptions('재난').some(option => option.value === '낙뢰'), 'Unused catalog types remain selectable.');
  const report = engine.readModel().reports[0];
  engine.openReport(report.id);
  const query = new URLSearchParams(location.search);
  assert.equal(location.pathname, '/incident');
  assert.equal(query.get('case'), report.eventId);
  assert.equal(query.get('report'), report.id);
});

test('latest report processing updates its row without changing parent event status', async t => {
  const { engine } = createRuntime();
  t.after(() => engine.dispose());
  await engine.initialize();
  const model = engine.readModel(), report = model.reports[0];
  const status = model.events.find(row => row.id === report.eventId).status;
  model.workspace.operations ??= { records: {} };
  model.workspace.operations.reportUpdates = [{ id: 'TEST-UPDATE', reportId: report.id, eventId: report.eventId,
    status: '처리 완료', team: 'Test response team', at: '2026-10-03T12:00+08:00', outcome: '처리 원문 기록' }];
  const row = engine.getReportRows(report.eventId).find(item => item.id === report.id);
  assert.equal(row.status, '처리 완료');
  assert.equal(row.team, 'Test response team');
  assert.equal(row.latestProcessedAt, '2026-10-03T12:00+08:00');
  assert.equal(row.processingNote, '처리 원문 기록');
  assert.equal(engine.readModel().events.find(item => item.id === report.eventId).status, status);
  assert.equal(engine.readModel().reports.length, 82);
});

test('dispose removes global listeners, pending work and the Windy observer', async () => {
  const runtime = createRuntime();
  try {
    await runtime.engine.initialize();
    assert.ok(runtime.document.listeners.size + runtime.window.listeners.size > 0);
    assert.ok(runtime.intervals.size > 0 && runtime.frames.size > 0);
    const revisions = runtime.snapshots.length;
    runtime.engine.dispose();
    assert.equal(runtime.document.listeners.size, 0);
    assert.equal(runtime.window.listeners.size, 0);
    assert.equal(runtime.timers.size + runtime.intervals.size + runtime.frames.size, 0);
    assert.ok(runtime.observers.every(observer => observer.disconnected));
    assert.equal(runtime.window.WindyGIS, undefined);
    runtime.engine.patchState({ route: 'water' });
    assert.equal(runtime.snapshots.length, revisions, 'Disposed engines cannot commit another view.');
    runtime.engine.dispose();
  } finally { runtime.engine.dispose(); }
});

test('disposing during initialization prevents a stale commit after a Next development remount', async () => {
  const runtime = createRuntime();
  const initializing = runtime.engine.initialize();
  runtime.engine.dispose();
  await initializing;
  assert.equal(runtime.snapshots.length, 0);
  assert.equal(runtime.document.listeners.size + runtime.window.listeners.size, 0);
  assert.equal(runtime.timers.size + runtime.intervals.size + runtime.frames.size, 0);
  assert.equal(runtime.window.WindyGIS, undefined);
});

function registerFixture() {
  const state = { route: 'events', opsDomain: '전체', opsDistrict: '전체', opsMukim: '전체', opsType: '',
    opsWaterZone: '전체', opsStatus: '전체', opsOrigin: '전체', opsQuery: '', opsFrom: '', opsTo: '', opsView: 'list' };
  const row = { id: 'EVT-TEST', title: '<script>접수 원문</script>', domain: '재난', type: '강풍', districts: ['Belait'],
    area: 'Test place', occurredAt: '2026-10-01T12:00', status: '대응 중', historical: false, team: 'Test team',
    mukimId: 'M1', mukimName: 'Test Mukim', completedSteps: 2, lastAction: '조치 원문', raw: {} };
  const model = { state, rows: [row], allRows: [row], scopeRows: [row], districts: ['Belait'], view: 'list' };
  const patches = [], commands = [];
  const engine = { getEventRegisterModel: () => model, getEventRegisterHtml: () => '<div id="map-fixture"></div>',
    getTypeOptions: () => [{ value: '강풍', label: '강풍' }], patchState: patch => patches.push(patch),
    openEvent: id => commands.push(['open', id]), command: (...args) => commands.push(args),
    mukims: [{ properties: { mukim_id: 'M1', district_id: 'Belait', name_en: 'Test Mukim' } }] };
  return { engine, model, patches, commands };
}

test('EventRegister translates labels while preserving canonical values and user text', () => {
  const { engine } = registerFixture();
  const markup = render(EventRegister, { engine, t: translate, HtmlView: htmlView() });
  assert.match(markup, /value="전체"/);
  assert.doesNotMatch(markup, /value="EN:전체"/);
  assert.match(markup, /EN:강풍/);
  assert.match(markup, /&lt;script&gt;접수 원문&lt;\/script&gt;/);
  assert.doesNotMatch(markup, /EN:&lt;script&gt;/);
  assert.doesNotMatch(markup, /data-action=|id="ops-query"/);
});

test('EventRegister emits region/search/reset commands and delegates map rendering once', () => {
  const fixture = registerFixture(), HtmlView = htmlView();
  const nodes = elements(EventRegister({ engine: fixture.engine, t: identity, HtmlView }));
  const change = (id, value) => nodes.find(node => node.props.id === id).props.onChange({ target: { value } });
  change('react-ops-domain', '재난');
  assert.deepEqual(fixture.patches.pop(), { opsDomain: '재난', opsType: '', opsWaterZone: '전체' });
  change('react-ops-district', 'Belait');
  assert.deepEqual(fixture.patches.pop(), { opsDistrict: 'Belait', opsMukim: '전체' });
  change('react-ops-mukim', 'M1');
  assert.deepEqual(fixture.patches.pop(), { opsMukim: 'M1', opsDistrict: 'Belait' });
  change('react-ops-query', 'raw search');
  assert.deepEqual(fixture.patches.pop(), { opsQuery: 'raw search' });
  nodes.find(node => node.props.className === 'ops-case-link text-left').props.onClick();
  assert.deepEqual(fixture.commands.pop(), ['open', 'EVT-TEST']);
  nodes.find(node => node.type === 'button' && React.Children.toArray(node.props.children).includes('초기화')).props.onClick();
  assert.equal(fixture.patches.at(-1).opsWaterZone, '전체');
  assert.equal(fixture.patches.at(-1).opsQuery, '');
  fixture.model.view = 'map';
  const result = EventRegister({ engine: fixture.engine, t: identity, HtmlView });
  assert.equal(result.type, HtmlView);
  assert.equal(result.props.engine, fixture.engine);
  assert.equal(result.props.html, fixture.engine.getEventRegisterHtml());
});

test('ReportTable bodyOnly avoids duplicate sections and preserves processing notes', () => {
  const props = { reports: [{ id: 'RPT-TEST', processingNote: '접수 원문', hasLocation: true }], eventId: 'EVT-TEST',
    onOpenReport() {}, t: translate };
  const body = render(ReportTable, { ...props, bodyOnly: true }), full = render(ReportTable, props);
  assert.equal((body.match(/<table /g) || []).length, 1);
  assert.doesNotMatch(body, /<section|<h2/);
  assert.equal((full.match(/<section/g) || []).length, 1);
  assert.match(body, /접수 원문/);
  assert.doesNotMatch(body, /EN:접수 원문/);
  const calls = [];
  const tree = ReportTable({ ...props, onAddReport: id => calls.push(['add', id]),
    onOpenReport: id => calls.push(['open', id]), onShowMap: id => calls.push(['map', id]) });
  elements(tree).filter(node => node.type === 'button').forEach(node => node.props.onClick());
  assert.deepEqual(calls, [['add', 'EVT-TEST'], ['open', 'RPT-TEST'], ['map', 'RPT-TEST']]);
  assert.match(render(ReportTable, { reports: [] }), /조회 조건에 해당하는 연결 신고가 없습니다/);
});

test('HtmlView preserves form values, checked state and untranslated text', () => {
  const HtmlView = htmlView(translate);
  const markup = render(HtmlView, { html: '<form><select name="status"><optgroup label="상태"><option>전체</option><option selected>접수</option></optgroup></select><input name="note" value="접수 원문"><input type="checkbox" checked><textarea>접수 원문</textarea><span translate="no">접수 원문</span><span data-no-translate>접수 원문</span><code>접수 원문</code><pre>접수 원문</pre></form>' });
  const nodes = htmlToDOM(markup);
  const selected = domNodes(nodes, node => node.name === 'option' && Object.hasOwn(node.attribs, 'selected'))[0];
  assert.equal(selected.attribs.value, '접수');
  assert.equal(domText(selected), 'EN:접수');
  const inputs = domNodes(nodes, node => node.name === 'input');
  assert.equal(inputs[0].attribs.value, '접수 원문');
  assert.ok(Object.hasOwn(inputs[1].attribs, 'checked'));
  for (const node of domNodes(nodes, node => ['textarea', 'span', 'code', 'pre'].includes(node.name))) {
    assert.equal(domText(node), '접수 원문', `${node.name} must keep original text.`);
  }
});

test('HtmlView isolates map controls and flow-status text from React reconciliation', () => {
  const HtmlView = htmlView(translate);
  for (const className of ['map-wrap', 'ops-gis-stage', 'dh-map-stage', 'w2-map-stage', 'va-map-wrap']) {
    const markup = render(HtmlView, { html: `<div class="${className}"><div class="map"></div><details><summary>접수</summary></details></div>` });
    const nodes = htmlToDOM(markup);
    assert.equal(nodes[0].attribs['data-imperative'], 'map');
    assert.equal(domText(domNodes(nodes, node => node.name === 'summary')[0]), '접수');
  }
  const status = htmlToDOM(render(HtmlView, { html: '<span id="v2-water-flow-status">흐름 효과</span>' }))[0];
  assert.equal(status.attribs['data-imperative'], 'map');
  assert.equal(domText(status), '흐름 효과');
});

test('HtmlView passes plain translated text to SVG chart titles', () => {
  const HtmlView = htmlView(translate);
  const tree = HtmlView({ html: '<svg role="img"><title>관측 추이</title><path d="M0 0L1 1"></path></svg>' });
  const title = elements(tree).find(node => node.type === 'title');
  assert.equal(title.props.children, 'EN:관측 추이');
});

test('HtmlView replaces a legacy report table without duplicating its heading', () => {
  const HtmlView = htmlView(identity, { search: '?case=EVT-TEST' });
  const calls = [];
  const engine = { getReportRows: id => { calls.push(id); return []; }, openReport() {} };
  const html = '<section class="ops-section panel"><div class="ops-section-head"><h2>연결 신고</h2></div><div class="dh-report-parent">Parent title</div><div class="ops-table-wrap dh-report-table"><table></table></div></section>';
  const markup = render(HtmlView, { html, engine });
  assert.equal((markup.match(/<section/g) || []).length, 1);
  assert.equal((markup.match(/<h2/g) || []).length, 1);
  assert.equal((markup.match(/<table /g) || []).length, 1);
  assert.match(markup, /data-react-feature="report-table"/);
  assert.deepEqual(calls, ['EVT-TEST']);
});
