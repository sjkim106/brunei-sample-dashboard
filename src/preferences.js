import { useSyncExternalStore } from 'react';
import '../display-preferences.js';
import '../ui-translations.js';
import '../ui-translations-extra.js';
import '../ui-localization.js';

const subscribe = listener => {
  window.addEventListener('brunei-preferences-change', listener);
  return () => window.removeEventListener('brunei-preferences-change', listener);
};
const snapshot = () => JSON.stringify(window.BruneiPreferences.get());
export function usePreferences() {
  const value = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { ...JSON.parse(value), t: window.BruneiUI.translate, set: window.BruneiPreferences.set };
}
