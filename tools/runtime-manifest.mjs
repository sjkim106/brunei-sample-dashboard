// Established selectors and GIS/workflow calculations compile into a private ES module.
// Order is explicit because the existing domain functions extend shared selectors.
export const domainSources = [
  'ui-terminology.js', 'router.js', 'river-sensor-layer.js', 'app.js',
  'weather-live.js', 'event-types.js', 'v2-core.js', 'water-map-overlays.js',
  'water-facility-icons.js', 'water-pipe-issues.js', 'water-pipe-flow.js',
  'v2-water.js', 'v2-analysis.js', 'leak-analysis-details.js', 'document-links.js',
  'v2-disaster.js', 'v2-history-gis.js', 'v2.js', 'admin-mukims.js',
  'data-monitoring.js', 'windy-map.js', 'dashboard-map.js',
  'disaster-history-map.js', 'disaster-history.js', 'disaster-photos.js',
  'event-reports.js', 'operations.js',
];
export const frameSources = ['windy-map-frame.html', 'windy-map-frame.js',
  'river-sensor-layer.js', 'dashboard-map.js', 'disaster-history-map.js',
  'dashboard-overview.css', 'disaster-history-map.css', 'windy-map-labels.css',
  'river-sensor-layer.css', 'appearance.css', 'display-preferences.js',
  'ui-translations.js', 'ui-translations-extra.js', 'ui-localization.js'];
