'use strict';

// Only explicit event-to-asset links affect a pipe. Historical leak points do not
// imply a current outage, and nearby pipes are never classified automatically.
function waterPipeIssuesV2(features = gis.features || []) {
  const pipes = new Map(features.filter(f => f.properties.kind === 'pipe').map(f => [f.properties.uid, f]));
  const issues = new Map();
  for (const event of waterCasesV2(false)) {
    if (event.type !== '수도' || event.hazardCode === 'water_inspection' || waterRunInfoV2(event).run?.closed) continue;
    const ids = new Set([event.assetId, ...(event.affectedAssetIds || [])].filter(Boolean));
    for (const id of ids) {
      const feature = pipes.get(id);
      if (!feature) continue;
      if (!issues.has(id)) issues.set(id, {feature, events: []});
      issues.get(id).events.push(event);
    }
  }
  return issues;
}

function waterIssueMarkerPositionV2(event, issues) {
  const linked = [...issues.values()].filter(issue => issue.events.some(c => c.id === event.id));
  const lines = linked.flatMap(({feature: f}) => f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : []);
  const at = event.coords;
  if (!lines.length) return at;
  if (!Array.isArray(at) || at.length !== 2 || !at.every(Number.isFinite)) {
    const line = lines[0], p = line[Math.floor(line.length / 2)];
    return [p[1], p[0]];
  }
  const scale = Math.cos(at[0] * Math.PI / 180);
  let best = null;
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const ax = (a[0] - at[1]) * scale, ay = a[1] - at[0];
    const dx = (b[0] - a[0]) * scale, dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    const distance = (ax + t * dx) ** 2 + (ay + t * dy) ** 2;
    if (!best || distance < best.distance) best = {distance, at: [a[1] + t * (b[1] - a[1]), a[0] + t * (b[0] - a[0])]};
  }
  return best?.at || at;
}

function waterPipeIssuePopupV2(issue) {
  const p = issue.feature.properties;
  return `<div class="w2-pipe-issue-popup"><strong>문제 구간 · 흐름 효과 정지</strong><span>${esc(p.name)}</span><p>이벤트에 연결된 관로를 붉게 표시합니다. 실제 단수·차단 상태는 미연동입니다.</p>${issue.events.map(c => `<div class="w2-pipe-issue-event"><b>${esc(c.title)}</b><small>${esc(c.pipeLinkBasis || '접수 자산 연결')} · ${esc(waterRunInfoV2(c).label)}</small>${opsButton('이벤트 상세', 'ops-open', c.id)}</div>`).join('')}<button class="btn small" data-action="v2-water-issue-fit" data-asset-id="${esc(p.uid)}">문제 구간 확대</button></div>`;
}
