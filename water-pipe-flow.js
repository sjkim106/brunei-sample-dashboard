'use strict';

// Decorative motion follows source geometry order, not a hydraulic flow model.
// A single SVG path sits above the Canvas network; CSS animates its dash offset.
function mountWaterPipeFlowV2(map, features, issues = new Map()) {
  const pane = map.createPane('waterFlowPane');
  pane.style.zIndex = '405';
  pane.style.pointerEvents = 'none';
  const renderer = L.svg({pane: 'waterFlowPane', padding: .15});
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const blockedIds = new Set(issues.keys());
  const records = features.filter(f => f.properties.kind === 'pipe' && !blockedIds.has(f.properties.uid)).flatMap(f => {
    const g = f.geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    return lines.filter(line => line.length > 1).map(line => {
      const latlngs = line.map(([lng, lat]) => [lat, lng]);
      return {assetId: f.properties.uid, latlngs, bounds: L.latLngBounds(latlngs)};
    });
  });
  const flow = L.polyline([], {
    pane: 'waterFlowPane', renderer, interactive: false, bubblingMouseEvents: false,
    className: 'w2-pipe-flow', color: '#bdd4e8', weight: 1.4, opacity: .8,
    dashArray: '7 29', lineCap: 'round', smoothFactor: 1,
  });
  let frame = null, key = '', moving = false, removed = false;
  const status = {enabled: false, visible: false, running: false, pipeSegments: 0, stoppedPipes: blockedIds.size};
  const update = () => {
    frame = null;
    if (removed) return;
    const enabled = !!state.waterShowPipeFlow && !!state.waterLayers.pipe;
    const visible = enabled && map.getZoom() >= WATER_ASSET_MIN_ZOOM.pipe;
    let indices = [];
    if (visible) {
      const bounds = map.getBounds().pad(.15);
      indices = records.flatMap((r, index) => bounds.intersects(r.bounds) ? [index] : []);
    }
    const nextKey = indices.join(',');
    if (nextKey !== key) {
      flow.setLatLngs(indices.map(i => records[i].latlngs));
      key = nextKey;
    }
    if (visible && indices.length) {
      if (!map.hasLayer(flow)) flow.addTo(map);
    } else if (map.hasLayer(flow)) map.removeLayer(flow);
    const running = visible && indices.length > 0 && !motion.matches && !document.hidden && !moving;
    pane.classList.toggle('w2-flow-paused', !running);
    Object.assign(status, {enabled, visible: map.hasLayer(flow), running, pipeSegments: indices.length});
    const label = document.getElementById('v2-water-flow-status');
    if (label) label.textContent = !state.waterShowPipeFlow ? '관로 흐름 효과 꺼짐' : !state.waterLayers.pipe ? '배수관 레이어를 켜면 흐름 표시' : !visible ? '확대하면 관로 흐름 표시' : motion.matches ? '흐름 효과 정지 · 동작 줄이기 설정' : '흐름 효과 · 실제 유량·방향 미연동';
  };
  const schedule = () => {if (frame === null && !removed) frame = requestAnimationFrame(update);};
  const start = () => {moving = true; pane.classList.add('w2-flow-paused'); status.running = false;};
  const end = () => {moving = false; schedule();};
  map.on('movestart zoomstart', start);
  map.on('moveend zoomend resize', end);
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  map.once('unload', () => {
    removed = true;
    if (frame !== null) cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', schedule);
    motion.removeEventListener('change', schedule);
    map.off('movestart zoomstart', start);
    map.off('moveend zoomend resize', end);
  });
  map._waterPipeFlow = {layer: flow, status, update, blockedIds, animatedAssetIds: new Set(records.map(r => r.assetId))};
  update();
}
