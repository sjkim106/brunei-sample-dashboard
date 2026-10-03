/* Read before styles load to use the saved appearance on the first paint. */
(() => {
  'use strict';
  const storageKey = 'brunei-display-preferences-v1';
  const normalize = value => ({ language: value?.language === 'en' ? 'en' : 'ko', theme: value?.theme === 'light' ? 'light' : 'dark' });
  let current;
  try { current = normalize(JSON.parse(localStorage.getItem(storageKey))); }
  catch { current = normalize(); }
  function apply() {
    document.documentElement.lang = current.language;
    document.documentElement.dataset.theme = current.theme;
    document.documentElement.style.colorScheme = current.theme;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', current.theme);
  }
  window.BruneiPreferences = {
    get: () => ({ ...current }),
    set(patch) {
      current = normalize({ ...current, ...patch });
      try { localStorage.setItem(storageKey, JSON.stringify(current)); } catch { /* Session settings still work without storage. */ }
      apply();
      dispatchEvent(new CustomEvent('brunei-preferences-change', { detail: { ...current } }));
    },
  };
  // Same-origin GIS frames and other tabs receive changes without reloading maps.
  addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    try { current = normalize(JSON.parse(event.newValue)); } catch { current = normalize(); }
    apply();
    dispatchEvent(new CustomEvent('brunei-preferences-change', { detail: { ...current } }));
  });
  apply();
})();
