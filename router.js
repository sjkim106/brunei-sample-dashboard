'use strict';

const appRouteNames = new Set(['overview','water','water-analysis','water-assets','disaster','disaster-history','river','history','weather','events','incident','tasks','insights','plans','sop','data']);
const routeNameFromPath = pathname => pathname.replace(/^\/+|\/+$/g, '');

function normalizeAppLocation() {
  // Old bookmarks use #incident?case=…; replace rather than add a history entry.
  const legacy = location.hash.slice(1).replace(/^\//, '');
  if (appRouteNames.has(legacy.split('?')[0])) {
    browserNavigationHistory.replaceState(browserNavigationHistory.state, '', '/'+legacy);
  }
  const name = routeNameFromPath(location.pathname);
  if (appRouteNames.has(name) && location.pathname !== '/'+name) {
    browserNavigationHistory.replaceState(browserNavigationHistory.state, '', '/'+name+location.search);
  } else if (location.pathname === '/' || location.pathname === '/index.html') {
    browserNavigationHistory.replaceState(browserNavigationHistory.state, '', '/disaster'+location.search);
  }
  normalizeLegacyBookmark();
}

function currentAppRoute() {
  const name = routeNameFromPath(location.pathname);
  return appRouteNames.has(name) ? name : 'disaster';
}

function renderAppRoute(scroll = true) {
  normalizeAppLocation();
  document.getElementById('sidebar')?.classList.remove('open');
  state.route = currentAppRoute();
  if (typeof hydrateOperationsRoute === 'function') hydrateOperationsRoute();
  render();
  if (scroll) window.scrollTo(0,0);
}

function navigateApp(route) {
  const url = new URL('/'+String(route).replace(/^#?\/?/, ''), location.origin);
  if (!appRouteNames.has(routeNameFromPath(url.pathname))) return;
  const target = url.pathname+url.search;
  const changed = location.pathname+location.search !== target || !!location.hash;
  if (changed && typeof environment !== 'undefined' && environment.navigate) {
    environment.navigate(target);
    return;
  }
  if (changed) browserNavigationHistory.pushState(null, '', target);
  renderAppRoute(changed);
}

document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  if (link.classList.contains('skip-link')) {
    event.preventDefault();
    document.getElementById('content').focus();
    return;
  }
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || !appRouteNames.has(routeNameFromPath(url.pathname)) || url.hash) return;
  event.preventDefault();
  navigateApp(url.pathname+url.search);
});
addEventListener('popstate', () => {
  if (typeof environment === 'undefined' || !environment.navigate) renderAppRoute();
});
addEventListener('hashchange', () => {
  if (appRouteNames.has(location.hash.slice(1).replace(/^\//,'').split('?')[0])) renderAppRoute();
});
normalizeAppLocation();
