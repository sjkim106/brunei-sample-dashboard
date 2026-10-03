const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../display-preferences.js'), 'utf8');
const preferenceKey = 'brunei-display-preferences-v1';
const store = new Map([['brunei-ui-prototype-v2', '{"events":[{"id":"UNCHANGED"}]}']]);
function page({ blocked = false } = {}) {
  const listeners = {}, changes = [], meta = {};
  const document = { documentElement: { dataset: {}, style: {} }, querySelector: () => ({ setAttribute: (key, value) => { meta[key] = value; } }) };
  const window = {
    document,
    localStorage: {
      getItem(key) { if (blocked) throw Error('Storage blocked'); return store.get(key) || null; },
      setItem(key, value) { if (blocked) throw Error('Storage blocked'); store.set(key, value); },
    },
    addEventListener(name, fn) { listeners[name] = fn; },
    dispatchEvent(event) { changes.push(event); listeners[event.type]?.(event); },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
  };
  window.window = window;
  vm.runInNewContext(code, window);
  return { settings: window.BruneiPreferences, document, listeners, changes, meta };
}
const first = page();
assert.equal(first.document.documentElement.lang, 'ko');
assert.equal(first.document.documentElement.dataset.theme, 'dark');
first.settings.set({ language: 'en', theme: 'light' });
assert.equal(first.document.documentElement.lang, 'en');
assert.equal(first.meta.content, 'light');
assert.equal(first.changes.at(-1).type, 'brunei-preferences-change');
const reload = page();
assert.equal(reload.settings.get().language, 'en');
assert.equal(reload.settings.get().theme, 'light');
assert.equal(store.get('brunei-ui-prototype-v2'), '{"events":[{"id":"UNCHANGED"}]}');
reload.listeners.storage({ key: preferenceKey, newValue: JSON.stringify({ language: 'ko', theme: 'dark' }) });
assert.equal(reload.document.documentElement.lang, 'ko');
assert.equal(reload.document.documentElement.dataset.theme, 'dark');
reload.listeners.storage({ key: 'unrelated', newValue: '{}' });
assert.equal(reload.settings.get().theme, 'dark');
store.set(preferenceKey, 'malformed');
assert.equal(page().settings.get().language, 'ko');
const blocked = page({ blocked: true });
blocked.settings.set({ language: 'en', theme: 'light' });
assert.equal(blocked.settings.get().language, 'en');
assert.equal(blocked.document.documentElement.dataset.theme, 'light');
blocked.settings.set({ language: 'invalid', theme: 'invalid' });
assert.equal(blocked.settings.get().theme, 'dark');
console.log('Display preferences passed: defaults, persistence, cross-frame changes, invalid/blocked storage and event-data isolation.');
