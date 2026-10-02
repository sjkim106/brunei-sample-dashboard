'use strict';
const browserNavigationHistory = window.history;

// Compatibility for records and bookmarks created before the label update.
function normalizeLegacyIdentifier(value) {
  return String(value)
    .replaceAll('시연-신규-', 'EVT-NEW-')
    .replace(/시연-(?=\d{4}-)/g, 'EVT-')
    .replaceAll('시연-ST-', 'ST-')
    .replaceAll('시연-CAM-', 'CAM-');
}

function migrateLegacyUiLabels(value) {
  if (typeof value === 'string') return normalizeLegacyIdentifier(value)
    .replaceAll('운영 시연', '예시 데이터')
    .replaceAll('시연 관제자', '관제자')
    .replaceAll('시연 예시', '예시 데이터')
    .replaceAll('시연 데이터', '예시 데이터')
    .replaceAll('시연', '예시');
  if (Array.isArray(value)) return value.map(migrateLegacyUiLabels);
  if (!value || typeof value !== 'object') return value;
  const result = {};
  // Keep canonical entries when both an old and a new identifier exist.
  const entries = Object.entries(value).sort(([a], [b]) =>
    Number(a === normalizeLegacyIdentifier(a)) - Number(b === normalizeLegacyIdentifier(b)));
  for (const [name, item] of entries) Object.defineProperty(result, normalizeLegacyIdentifier(name), {
    value: migrateLegacyUiLabels(item), enumerable: true, configurable: true, writable: true,
  });
  return result;
}

function normalizeLegacyBookmark() {
  const url = new URL(location.href);
  const split = url.hash.indexOf('?');
  const legacy = split >= 0;
  const params = legacy ? new URLSearchParams(url.hash.slice(split + 1)) : url.searchParams;
  const id = params.get('case');
  if (!id || normalizeLegacyIdentifier(id) === id) return;
  params.set('case', normalizeLegacyIdentifier(id));
  if (legacy) url.hash = url.hash.slice(0, split + 1) + params.toString();
  browserNavigationHistory.replaceState(browserNavigationHistory.state, '', url.pathname+url.search+url.hash);
}
normalizeLegacyBookmark();
// Registered before the application router, so old deep links still resolve.
addEventListener('hashchange', normalizeLegacyBookmark);
addEventListener('popstate', normalizeLegacyBookmark);
