'use strict';

// Water command view. The source GIS and demonstration cases keep separate selections.
const waterLayerMetaV2 = [
  ['zone', '급수구역', '#69e3ad'],
  ['pipe', '배수관', '#5d8cb7'],
  ['connection', '연결관', '#91bad1'],
  ['valve', '밸브', '#dbabfa'],
  ['hydrant', '소화전', '#ff927b'],
  ['reservoir', '저수시설', '#9eb5ff'],
  ['leak', '누수 이력', '#ffbb66'],
];

function waterStateV2() {
  state.waterCommandZone ??= '전체';
  state.waterIncident ??= 'EVT-2026-014';
  state.waterShowDemoPressure ??= true;
  state.waterSelectedAsset ??= null;
  state.waterAdminDistrict ??= '전체';
  state.waterAdminMukim ??= '전체';
  state.waterShowDistricts ??= true;
  state.waterShowMukims ??= true;
  state.waterShowPipeFlow ??= true;
  state.waterRegionPanelOpen ??= window.innerWidth > 760;
  state.waterLegendOpen ??= window.innerWidth > 760;
  state.waterLayers ??= Object.fromEntries([...waterLayerMetaV2.map(([key]) => [key, true]), ['incidents', true]]);
}

function waterCasesV2(scoped = true) {
  const cases = [...saved.events,...(typeof v2Cases !== 'undefined' ? v2Cases : [])].filter(c => c.type === '수도' || c.type === '시설').map(c=>caseById(c.id));
  return scoped ? cases.filter(c => (state.waterCommandZone === '전체' || c.area === state.waterCommandZone) && adminEventInRegion(c, state.waterAdminDistrict, state.waterAdminMukim)) : cases;
}

function waterSelectedCaseV2() {
  const cases = waterCasesV2().filter(c => !waterRunInfoV2(c).run?.closed);
  return cases.find(c => c.id === state.waterIncident) || cases[0] || null;
}

function waterRunInfoV2(c) {
  const run = c && typeof caseRun === 'function' ? caseRun(c.id) : null;
  const steps = run?.stepStates || [];
  const completed = steps.filter(s => s === 'completed').length;
  const allDone = steps.length > 0 && completed === steps.length;
  const label = run?.closed ? '종결' : allDone ? '조치 완료 · 종결 대기' : steps.includes('submitted') ? '검토 대기' : steps.includes('in_progress') ? '수행 중' : '조치 대기';
  return {run, steps, completed, allDone, label, color: run?.closed ? 'gray' : allDone ? 'teal' : steps.includes('submitted') ? 'amber' : 'blue'};
}

function waterSourceFeaturesV2(zone = state.waterCommandZone) {
  return (gis.features || []).filter(f => (zone === '전체' || f.properties.zone === zone) && adminFeatureInRegion(f, state.waterAdminDistrict, state.waterAdminMukim));
}

function waterAdminScopeLabelV2() {
  return `${adminDistrictLabel(state.waterAdminDistrict)}${state.waterAdminMukim !== '전체' ? ' · ' + adminMukimLabel(state.waterAdminMukim) : ''}`;
}

function waterResetRegionSelectionV2() {
  state.waterSelectedAsset = null;
  state.waterIncident = null;
  state.waterMapView = null;
  state.waterMapTarget = {view: null};
}

function waterAdminControlsV2(zones) {
  const active = waterCasesV2(false).filter(c => !waterRunInfoV2(c).run?.closed);
  return `<details class="w2-admin-control" id="v2-water-admin-control" ${state.waterRegionPanelOpen ? 'open' : ''}>
    <summary>지역 선택<span>${esc(state.waterAdminMukim !== '전체' ? adminMukimLabel(state.waterAdminMukim) : adminDistrictLabel(state.waterAdminDistrict))}</span></summary>
    <div class="w2-admin-fields"><label for="v2-water-admin-district">구 · District</label><select id="v2-water-admin-district">${['전체', 'Brunei-Muara', 'Tutong', 'Belait', 'Temburong'].map(d => `<option value="${esc(d)}" ${state.waterAdminDistrict === d ? 'selected' : ''}>${esc(adminDistrictLabel(d))}</option>`).join('')}</select>
    ${adminMukimSelect({id: 'v2-water-admin-mukim', district: state.waterAdminDistrict, mukim: state.waterAdminMukim, rows: active})}
    <label for="v2-water-zone">급수자료 구역</label><select id="v2-water-zone">${zones.map(z => `<option value="${esc(z)}" ${state.waterCommandZone === z ? 'selected' : ''}>${z === 'Lambak' ? 'Lambak · A/B 미구분' : esc(z)}</option>`).join('')}</select>
    <button class="btn small" data-action="v2-water-fit">${icon('expand')}선택 지역 전체</button>
    <p>GADM 4.1 · 참고 행정경계<br>급수자료 구역과 함께 선택하면 교차 적용</p></div></details>`;
}

function waterLayerLegendV2() {
  return `<details class="gis-layer-legend w2-layer-legend" id="v2-water-layer-legend" ${state.waterLegendOpen ? 'open' : ''}>
    <summary>레이어·범례</summary>
    <div class="w2-layer-legend-body" aria-label="수도 지도 레이어 표시 선택">
      <div class="w2-layer-legend-grid">
        <label class="w2-layer ${state.waterShowDistricts ? 'is-on' : ''}"><input type="checkbox" id="v2-water-admin-district-layer" ${state.waterShowDistricts ? 'checked' : ''}><i class="w2-legend-symbol w2-key-district" aria-hidden="true"></i><span>구 경계</span></label>
        <label class="w2-layer ${state.waterShowMukims ? 'is-on' : ''}"><input type="checkbox" id="v2-water-admin-mukim-layer" ${state.waterShowMukims ? 'checked' : ''}><i class="w2-legend-symbol w2-key-mukim" aria-hidden="true"></i><span>무킴 경계</span></label>
        ${waterLayerMetaV2.map(([key, label, color]) => `<label class="w2-layer ${state.waterLayers[key] ? 'is-on' : ''}"><input type="checkbox" id="v2-water-layer-${key}" ${state.waterLayers[key] ? 'checked' : ''}><i class="w2-legend-symbol w2-key-${key}" style="--layer-color:${color}" aria-hidden="true">${waterFacilitySymbolV2(key)}</i><span>${label}</span></label>`).join('')}
        <label class="w2-layer ${state.waterLayers.incidents ? 'is-on' : ''}"><input type="checkbox" id="v2-water-layer-incidents" ${state.waterLayers.incidents ? 'checked' : ''}><i class="w2-legend-symbol w2-key-incidents" aria-hidden="true"></i><span>이벤트</span></label>
        <label class="w2-layer w2-flow-toggle ${state.waterShowPipeFlow ? 'is-on' : ''}" title="관로 표시 효과입니다. 실제 유량과 흐름 방향은 반영하지 않습니다."><input type="checkbox" id="v2-water-flow" ${state.waterShowPipeFlow ? 'checked' : ''}><i class="w2-legend-symbol w2-flow-key" aria-hidden="true"></i><span>관로 흐름</span></label>
      </div>
      <p>저수시설 12 · 소화전 14 · 밸브·연결관 18단계부터 표시</p>
    </div>
  </details>`;
}

function waterPanelHeadV2(name, aside = '', symbol = '') {
  return `<div class="w2-panel-head"><h2>${symbol ? icon(symbol) : ''}${name}</h2>${aside}</div>`;
}

function waterCommandV2() {
  waterStateV2();
  const selected = waterSelectedCaseV2();
  if (selected) state.waterIncident = selected.id;
  const cases = waterCasesV2();
  const caseIds = new Set(cases.map(c => c.id));
  const live = opsRecords().filter(c => !c.historical && caseIds.has(c.id));
  const active = live.filter(c => c.status !== '종결');
  const source = waterSourceFeaturesV2();
  const assets = source.filter(f => !['zone', 'leak'].includes(f.properties.kind));
  const leaks = source.filter(f => f.properties.kind === 'leak');
  const pending = leaks.filter(f => f.properties.repairStatus === 'Pending').length;
  const activeCases = active.length;
  const reviewCases = active.filter(c => ['검토 대기', '종결 검토'].includes(c.status)).length;
  const zones = ['전체', 'Gadong', 'Lambak A', 'Lambak B', 'Lambak'];
  return `<div class="w2-command">
    <div class="w2-kpis" aria-label="수도 관제 현황">
      <button class="w2-kpi" data-action="ops-dashboard-stat" data-domain="수도" data-status="진행"><span>활성 이벤트 ${badge('예시 데이터', 'amber')}</span><strong>${activeCases}<small>건</small></strong><p>선택 지역 · 종결 ${cases.length - activeCases}건</p></button>
      <button class="w2-kpi" data-action="ops-dashboard-stat" data-domain="수도" data-status="검토 대기"><span>검토 대기 ${badge('예시 데이터', 'amber')}</span><strong>${reviewCases}<small>건</small></strong><p>조치 결과·종결 검토</p></button>
      <div class="w2-kpi"><span>선택 지역 수도시설 ${badge('제공 GIS', 'teal')}</span><strong>${fmt(assets.length)}<small>개</small></strong><p>${esc(waterAdminScopeLabelV2())} · 선택 경계와 겹치는 원천 도형</p></div>
      <div class="w2-kpi"><span>누수 이력 ${badge('과거 기록')}</span><strong>${fmt(leaks.length)}<small>건</small></strong><p>원천상 미수리 ${pending} · 수리 완료 ${leaks.length - pending}</p></div>
    </div>
    <div class="w2-grid">
      <aside class="w2-column w2-response-column" aria-label="이벤트와 대응 현황">
        <section class="panel">${waterPanelHeadV2('수도·시설 이벤트', badge('예시 데이터', 'amber'), 'alert')}<div class="w2-case-list">${cases.filter(c => !waterRunInfoV2(c).run?.closed).map(c => {
          const info = waterRunInfoV2(c);
          return `<div class="w2-case-item"><button class="w2-case ${selected?.id === c.id ? 'is-selected' : ''}" data-action="v2-water-case" data-case-id="${esc(c.id)}" aria-pressed="${selected?.id === c.id}"><div class="w2-case-meta"><span>${esc(c.id)}</span><span>${esc(c.time)}</span></div><div class="w2-case-title">${esc(c.title)}${icon('chevron')}</div><div class="w2-case-footer"><span>${esc(c.area)} · ${esc(c.type)}</span>${opsStatusBadge(opsGet(c.id))}</div></button>${selected?.id === c.id ? `<button class="w2-case-detail" data-action="ops-open" data-id="${esc(c.id)}">이벤트 상세${icon('chevron')}</button>` : ''}</div>`;
        }).join('') || '<div class="w2-empty">선택한 지역에 등록된 이벤트가 없습니다.</div>'}</div><div class="w2-panel-note">화면 검토용 이벤트입니다. 과거 누수 이력 11건과 별도로 관리합니다.</div></section>
        ${opsDashboardTrend(live)}
      </aside>
      <div class="w2-column w2-map-column">
        <section class="panel w2-map-panel">
          <div class="w2-map-header"><div><h2>${icon('pin')}수도시설 관제 지도</h2><span>원천 좌표 적용 · WGS 84</span></div>${badge('제공 GIS', 'teal')}</div>
          <div class="w2-map-stage"><div id="v2-water-map" class="w2-map" aria-label="수도시설 GIS와 이벤트 지도"></div>${waterAdminControlsV2(zones)}${waterLayerLegendV2()}<div class="w2-map-caption"><strong>${esc(waterAdminScopeLabelV2())}</strong><span>${source.length ? '시설·누수 원천 이력 · 현재 경보와 별도' : '선택 경계와 겹치는 제공 시설·누수 이력 없음'}</span></div></div>
          <div class="w2-map-legend"><span><i class="w2-line-key"></i>실선·채움: 제공 GIS</span><span><i class="w2-issue-key"></i>붉은 관로: 문제 구간</span><span><i class="w2-incident-key"></i>이벤트 위치</span><span><i class="w2-leak-key pending"></i>원천상 미수리</span><span><i class="w2-leak-key repaired"></i>원천상 수리 완료</span><span id="v2-water-flow-status" class="w2-flow-status">흐름 효과 · 실제 유량·방향 미연동</span><span class="w2-map-count">${fmt(source.filter(f => state.waterLayers[f.properties.kind]).length)}개 시설·이력 도형</span></div>
        </section>
        <section class="panel w2-selected-panel" id="v2-water-selected">${waterAssetSummaryV2()}</section>
      </div>
      <aside class="w2-column w2-analysis-column" aria-label="이벤트 통계와 분석">
        <div class="w2-status-summary">${opsDashboardSummary(live, active, {domain: '수도'})}</div>
        ${waterPressurePanelV2(selected)}
      </aside>
    </div>
  </div>`;
}

function waterPressurePanelV2(selected) {
  const supportedZones = ['Gadong', 'Lambak A', 'Lambak B'];
  const inScope = selected && waterCasesV2().some(c => c.id === selected.id);
  const zone = inScope && supportedZones.includes(selected.area) && waterSourceFeaturesV2().some(f => f.properties.zone === selected.area) ? selected.area : null;
  const offset = zone ? {'Gadong': 0, 'Lambak A': -.35, 'Lambak B': .2}[zone] : 0;
  const values = zone ? [3.6, 3.7, 3.7, 3.6, 3.8, 3.7, 3.6, 3.4, 3.1, 2.9, 3.1, 3.3].map(v => v + offset) : [];
  const demo = state.waterShowDemoPressure && !!zone;
  const toggle = `<label class="w2-demo-switch w2-demo-switch-header" for="v2-water-pressure-demo"><input id="v2-water-pressure-demo" type="checkbox" ${demo ? 'checked' : ''} ${zone ? '' : 'disabled'}><span>예시 데이터 보기</span></label>`;
  return `<section class="panel w2-pressure-panel">${waterPanelHeadV2('압력 추이 분석', toggle, 'chart')}<div class="w2-pressure-body"><div class="w2-pressure-context"><strong>${esc(zone || '선택 지역')}</strong>${badge(demo ? '합성 시계열' : '미연동', demo ? 'amber' : 'gray')}</div><p class="w2-pressure-disclaimer">${demo ? '실제 판정 미제공 · 화면 검토용 예시입니다.' : '실제 압력·유량 연결 대기 · 현재 판정 미제공'}</p>${demo ? `<div class="w2-pressure-numbers"><div><span>초기값</span><strong>${values[0].toFixed(1)}<small>bar</small></strong></div><div><span>마지막값</span><strong>${values.at(-1).toFixed(1)}<small>bar</small></strong></div></div>${chart(values, {width: 250, height: 142, max: 5, color: '#4982be', label: `${zone} 합성 압력 추이 · 실제 관측 아님`})}<div class="w2-chart-axis"><span>00시</span><span>06시</span><span>11시</span></div>` : `<div class="w2-pressure-empty">${icon('chart')}<strong>${zone ? '실측 시계열 없음' : '선택 지역의 분석 예시 없음'}</strong><span>${zone ? '연결된 관측자료가 없습니다.' : '현재 지역 조건에 맞는 예시 데이터가 없습니다.'}</span></div>`}<button class="w2-text-link" data-action="v2-water-analysis">구역 분석 화면${icon('chevron')}</button></div></section>`;
}

function waterAssetSummaryV2() {
  const f = (gis.features || []).find(f => f.properties.uid === state.waterSelectedAsset);
  if (!f) return `<div class="w2-asset-compact is-empty">${icon('pin')}<span>시설을 선택하면 자산 상세정보를 열 수 있습니다.</span></div>`;
  const p = f.properties;
  const label = waterLayerMetaV2.find(([key]) => key === p.kind)?.[1] || p.kind;
  const issue = waterPipeIssuesV2().get(p.uid);
  if (issue) return `<div class="w2-asset-compact w2-issue-selected"><div>${badge('문제 구간', 'red')}<strong>${esc(p.name)}</strong><span>흐름 효과 정지 · 예시 연결</span></div>${opsButton('연결 이벤트 '+issue.events.length+'건', 'ops-open', issue.events[0].id)}</div>`;
  return `<div class="w2-asset-compact"><div>${badge(label, 'blue')}<strong>${esc(p.name)}</strong><span>${esc(p.zone)}</span></div><button class="btn small" data-action="v2-water-history">자산 상세${icon('chevron')}</button></div>`;
}

function waterSopPanelV2(c) {
  const info = waterRunInfoV2(c);
  const defs = c && typeof caseStepsV2 === 'function' ? caseStepsV2(c) : [];
  const names = defs.length ? defs.map(d => d[0]) : ['신고 접수 확인', '현장 확인', '복구 업무 배정', '복구 결과 검토', '종결 검토'];
  const labels = {blocked: '선행 업무 대기', ready: '시작 가능', in_progress: '수행 중', submitted: '검토 대기', completed: '완료', waived: '면제', cancelled: '취소'};
  return `<section class="panel w2-sop-panel">${waterPanelHeadV2('선택 이벤트 SOP', c ? badge(info.label, info.color) : '', 'list')}<div class="w2-sop-body"><div class="w2-sop-heading"><span>${c ? esc(c.area) + ' · 대응 절차' : '선택 이벤트 없음'}</span><b>${info.completed}<small> / ${info.steps.length} 완료</small></b></div><div class="w2-progress" role="progressbar" aria-label="검토가 완료된 조치" aria-valuemin="0" aria-valuemax="${info.steps.length || 1}" aria-valuenow="${info.completed}"><i style="width:${info.steps.length ? info.completed / info.steps.length * 100 : 0}%"></i></div><ol class="w2-steps">${info.steps.map((status, i) => `<li class="${status === 'completed' ? 'is-completed' : status === 'in_progress' || status === 'submitted' ? 'is-current' : ''}"><span class="w2-step-num">${status === 'completed' ? icon('check') : i + 1}</span><div><strong>${esc(Array.isArray(c?.steps?.[i]) ? c.steps[i][0] : c?.steps?.[i]?.title || c?.steps?.[i]?.label || names[i] || `조치 ${i + 1}`)}</strong><small>${esc(labels[status] || status)}</small></div></li>`).join('')}</ol>${c ? `<button class="btn primary w2-full" data-action="v2-water-sop" data-case-id="${esc(c.id)}">${icon('list')}${info.run?.closed ? '종결 이벤트 · 조치 이력' : info.allDone ? '종결 조건 확인' : 'SOP 수행·검토'}</button>` : ''}</div><div class="w2-panel-note">제출 후 검토자가 완료를 승인합니다. 조치 완료와 이벤트 종결은 별도입니다.</div></section>`;
}

function mountWaterV2() {
  const target = document.getElementById('v2-water-map');
  if (!target || !window.L) return;
  waterStateV2();
  const map = L.map(target, {zoomControl: false, preferCanvas: true, scrollWheelZoom: true}).setView([4.943, 114.948], 12);
  map._waterV2 = true;
  maps.push(map);
  L.control.zoom({position: 'topright', zoomInTitle: '확대', zoomOutTitle: '축소'}).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 기여자'}).addTo(map);
  const control = document.getElementById('v2-water-admin-control');
  if (control) {
    L.DomEvent.disableClickPropagation(control);
    L.DomEvent.disableScrollPropagation(control);
    control.addEventListener('toggle', () => {
      state.waterRegionPanelOpen = control.open;
      if (control.open && target.clientWidth < 470) document.getElementById('v2-water-layer-legend').open = false;
    });
  }
  const layerLegend = document.getElementById('v2-water-layer-legend');
  if (layerLegend) {
    L.DomEvent.disableClickPropagation(layerLegend);
    L.DomEvent.disableScrollPropagation(layerLegend);
    layerLegend.addEventListener('toggle', () => {
      state.waterLegendOpen = layerLegend.open;
      if (layerLegend.open && target.clientWidth < 470 && control) control.open = false;
    });
    if (layerLegend.open && control?.open && target.clientWidth < 470) control.open = false;
  }
  const districtFeatures = ndmcDistricts?.features || [];
  const mukimFeatures = adminMukimsForDistrict(state.waterAdminDistrict);
  const districtPane = map.createPane('waterDistrictPane');
  districtPane.style.zIndex = '350';
  const mukimPane = map.createPane('waterMukimPane');
  mukimPane.style.zIndex = '360';
  // Keep linear networks legible below facilities, with active events always on top.
  for (const [name, zIndex] of [['waterZonePane',370], ['waterPipePane',400], ['waterIssuePipePane',415], ['waterFacilityPane',420], ['waterLeakPane',430], ['waterSelectionPane',440], ['waterEventPane',460], ['waterSummaryPane',425]]) {
    map.createPane(name).style.zIndex = zIndex;
  }
  const chooseRegion = (district, mukim = '전체') => {
    state.waterAdminDistrict = district;
    state.waterAdminMukim = mukim;
    waterResetRegionSelectionV2();
    render();
  };
  if (state.waterShowDistricts) L.geoJSON({type: 'FeatureCollection', features: districtFeatures}, {
    pane: 'waterDistrictPane',
    style: f => ({color: f.properties.district_id === state.waterAdminDistrict ? '#ffda75' : '#c1d0df', weight: f.properties.district_id === state.waterAdminDistrict ? 3.2 : 2.2, fillColor: '#ffda75', fillOpacity: f.properties.district_id === state.waterAdminDistrict ? .035 : 0, opacity: 1}),
    onEachFeature: (f, layer) => {
      layer.bindTooltip(`${esc(adminDistrictLabel(f.properties.district_id))} · 구 경계`, {sticky: true});
      layer.on('click', e => {if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent); chooseRegion(f.properties.district_id);});
    },
  }).addTo(map);
  if (state.waterShowMukims) L.geoJSON({type: 'FeatureCollection', features: mukimFeatures}, {
    pane: 'waterMukimPane',
    style: f => ({color: f.properties.mukim_id === state.waterAdminMukim ? '#ffda75' : '#b5a2f3', weight: f.properties.mukim_id === state.waterAdminMukim ? 3.2 : 1.5, fillColor: '#ffda75', fillOpacity: f.properties.mukim_id === state.waterAdminMukim ? .08 : 0, opacity: .95, dashArray: f.properties.mukim_id === state.waterAdminMukim ? null : '6 5'}),
    onEachFeature: (f, layer) => {
      layer.bindTooltip(`${esc(f.properties.name_en)} · 무킴 · GADM 4.1 참고 경계`, {sticky: true});
      layer.on('click', e => {if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent); chooseRegion(f.properties.district_id, f.properties.mukim_id);});
    },
  }).addTo(map);
  const fs = waterSourceFeaturesV2();
  const pipeIssues = waterPipeIssuesV2(fs);
  map._waterPipeIssues = pipeIssues;
  const issueForEvent = id => [...pipeIssues.values()].find(issue => issue.events.some(c => c.id === id));
  const selectIssue = (issue, eventId = issue.events[0].id) => {
    waterCaptureMapV2(map);
    const previousAsset = state.waterSelectedAsset;
    state.waterSelectedAsset = issue.feature.properties.uid;
    state.waterIncident = eventId;
    if (document.documentElement.dataset.appFramework === 'react') { render(); return; }
    // Preserve the map and popup while synchronizing the surrounding selection.
    document.querySelectorAll('.w2-case-detail').forEach(el => el.remove());
    document.querySelectorAll('.w2-case').forEach(el => {
      const selected = el.dataset.caseId === eventId;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-pressed', String(selected));
      if (selected) el.insertAdjacentHTML('afterend', `<button class="w2-case-detail" data-action="ops-open" data-id="${esc(eventId)}">이벤트 상세${icon('chevron')}</button>`);
    });
    document.getElementById('v2-water-selected').innerHTML = waterAssetSummaryV2();
    const pressure = document.querySelector('.w2-pressure-panel');
    if (pressure) pressure.outerHTML = waterPressurePanelV2(caseById(eventId));
    for (const {layer,kind} of assetLayers) if ([previousAsset,state.waterSelectedAsset].includes(layer.feature.properties.uid)) {
      if (['valve','connection','hydrant','reservoir'].includes(kind) && layer.setIcon) layer.setIcon(waterFacilityIconV2(kind,layer.feature.properties.uid===state.waterSelectedAsset));
      else if (layer.setStyle) layer.setStyle(styles(layer.feature));
    }
    for (const [id, marker] of eventMarkers) marker.setIcon(waterAlertIconV2({pulse:!!issueForEvent(id)||/누수/.test(caseById(id)?.title||''),selected:id===eventId}));
  };
  const styles = f => {
    const key = f.properties.kind;
    const selected = f.properties.uid === state.waterSelectedAsset;
    const point = ['Point','MultiPoint'].includes(f.geometry.type);
    if (key === 'pipe' && pipeIssues.has(f.properties.uid)) return {pane:'waterIssuePipePane',color:'#ff586e',weight:selected?6:4.5,opacity:1,fill:false,lineCap:'round'};
    const color = selected ? '#ffda75' : key === 'leak' ? (f.properties.repairStatus === 'Pending' ? '#ffbb66' : '#69e3ad') : waterLayerMetaV2.find(([kind]) => kind === key)?.[2] || '#a3bce9';
    const pane = selected ? 'waterSelectionPane' : key === 'zone' ? 'waterZonePane' : ['pipe','connection'].includes(key) ? 'waterPipePane' : key === 'leak' ? 'waterLeakPane' : 'waterFacilityPane';
    return {pane, color: point ? (selected ? '#ffffff' : '#101c29') : color, weight: point ? (selected ? 2.5 : key === 'leak' ? 1.8 : .9) : selected ? 4 : key === 'zone' ? 2 : key === 'pipe' ? 2.3 : 1.4, opacity: key === 'connection' && !selected ? .85 : 1, fillColor: color, fillOpacity: key === 'zone' ? .045 : 1, dashArray: key === 'zone' ? '9 5' : null};
  };
  const facilityPoints = [];
  const assetLayers = [];
  const displayFeatures = fs.map(f => f.properties.kind === 'connection' ? waterConnectionDisplayV2(f) : f);
  const assets = L.geoJSON({type: 'FeatureCollection', features: displayFeatures}, {
    filter: f => !!state.waterLayers[f.properties.kind],
    style: styles,
    pointToLayer: (f, latlng) => {
      const key = f.properties.kind;
      const selected = f.properties.uid === state.waterSelectedAsset;
      if(key==='leak')return L.marker(latlng,{pane:'waterLeakPane',icon:waterAlertIconV2({pulse:f.properties.repairStatus==='Pending',repaired:f.properties.repairStatus!=='Pending',historical:true,selected}),title:'누수 과거 기록'});
      if(['valve','connection','hydrant','reservoir'].includes(key))return L.marker(latlng,{pane:'waterFacilityPane',icon:waterFacilityIconV2(key,selected),keyboard:true,bubblingMouseEvents:false,title:f.properties.name+(key==='connection'?' · 원천 선형 중간 위치':''),alt:f.properties.name,zIndexOffset:selected?500:0});
      const marker = L.circleMarker(latlng, {...styles(f), radius: selected ? 8 : key === 'reservoir' ? 5 : 2});
      facilityPoints.push({marker, key, selected});
      return marker;
    },
    onEachFeature: (f, layer) => {
      const p = f.properties;
      assetLayers.push({layer,kind:p.kind});
      const label = waterLayerMetaV2.find(([key]) => key === p.kind)?.[1] || p.kind;
      const issue = pipeIssues.get(p.uid);
      if (issue) layer.bindPopup(waterPipeIssuePopupV2(issue),{className:'w2-issue-popup',minWidth:225,maxWidth:275,autoPanPadding:[35,40]});
      layer.bindTooltip(`${esc(p.zone)} · ${esc(label)}${issue?' · 문제 구간 · 흐름 효과 정지':p.kind === 'leak' ? ' · 과거 원천 '+(p.repairStatus==='Pending'?'미수리 기록':'수리 완료 기록') : p.kind === 'connection' ? ' · 원천 선형 중간 위치' : ''}`);
      layer.on('click', e => {
        if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
        if (issue) {selectIssue(issue);return;}
        waterCaptureMapV2(map);
        state.waterSelectedAsset = p.uid;
        render();
      });
    },
  }).addTo(map);
  // Let Leaflet animate the existing layers. Only touch facility visibility
  // when a configured zoom threshold is crossed, not on every wheel step.
  const assetsByKind = new Map();
  for (const item of assetLayers) {
    if (!assetsByKind.has(item.kind)) assetsByKind.set(item.kind, {visible: true, layers: []});
    assetsByKind.get(item.kind).layers.push(item.layer);
  }
  let previousRadius = null;
  const resizeFacilities = () => {
    const zoom = map.getZoom();
    let visibleAssets = 0;
    for (const [kind, bucket] of assetsByKind) {
      const visible = zoom >= (WATER_ASSET_MIN_ZOOM[kind] || 0);
      if (visible !== bucket.visible) {
        for (const layer of bucket.layers) {
          if (visible) assets.addLayer(layer); else assets.removeLayer(layer);
        }
        bucket.visible = visible;
      }
      if (visible) visibleAssets += bucket.layers.length;
    }
    map._waterVisibility = {zoom, visibleAssets, hiddenAssets: assetLayers.length - visibleAssets};
    const radius = zoom < 13 ? 1.8 : zoom < 15 ? 2.7 : 3.8;
    if (radius !== previousRadius) {
      for (const {marker, key, selected} of facilityPoints) {
        if (!selected && !['leak','reservoir'].includes(key)) marker.setRadius(radius);
      }
      previousRadius = radius;
    }
  };
  map.on('zoomend', resizeFacilities);
  map._waterAssets = assets;
  map._waterEventMarkers = [];
  const eventMarkers = new Map();
  if (state.waterLayers.incidents) {
    const selected = waterSelectedCaseV2();
    const markerCases = new Map(waterCasesV2().map(c => [c.id, c]));
    for (const issue of pipeIssues.values()) for (const c of issue.events) markerCases.set(c.id,c);
    [...markerCases.values()].filter(c => !waterRunInfoV2(c).run?.closed).forEach(c => {
      const issue = issueForEvent(c.id);
      const position = issue ? waterIssueMarkerPositionV2(c,pipeIssues) : c.coords;
      if (!Array.isArray(position) || position.length !== 2 || !position.every(Number.isFinite)) return;
      const active = selected?.id === c.id;
      const marker = L.marker(position, {pane:'waterEventPane',icon:waterAlertIconV2({pulse:!!issue||/누수/.test(c.title||''),selected:active}),title:c.title+(issue?' · 문제 관로':'')}).addTo(map).bindTooltip(`${esc(c.title)} · ${issue?'문제 관로 연결점':'이벤트 위치'}`).on('click', e => {
        if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
        if (issue) {selectIssue(issue,c.id);return;}
        waterCaptureMapV2(map);
        state.waterIncident = c.id;
        render();
      });
      if (issue) marker.bindPopup(waterPipeIssuePopupV2(issue),{className:'w2-issue-popup',minWidth:225,maxWidth:275,autoPanPadding:[35,40]});
      eventMarkers.set(c.id,marker);
      map._waterEventMarkers.push(marker);
    });
  }
  const fit = () => {
    const mukim = adminMukimById(state.waterAdminMukim);
    const district = districtFeatures.find(f => f.properties.district_id === state.waterAdminDistrict);
    const fitFeatures = mukim ? [mukim] : district ? [district] : fs.length ? fs : districtFeatures;
    const bounds = L.geoJSON({type: 'FeatureCollection', features: fitFeatures}).getBounds();
    const left = control?.open ? Math.min(control.offsetWidth + 20, map.getSize().x * .42) : 25;
    if (bounds.isValid()) map.fitBounds(bounds, {paddingTopLeft: [left, 30], paddingBottomRight: [30, 50], maxZoom: 16, animate: false});
    else map.setView([4.943, 114.948], 12, {animate: false});
    waterCaptureMapV2(map);
  };
  map._waterFit = fit;
  // Keep an explicit selection target through the previous map's teardown events.
  const requestedView = state.waterMapTarget;
  delete state.waterMapTarget;
  const view = requestedView ? requestedView.view : state.waterMapView;
  if (view && Array.isArray(view.center) && view.center.every(Number.isFinite) && Number.isFinite(view.zoom)) map.setView(view.center, view.zoom, {animate: false});
  else fit();
  resizeFacilities();
  mountWaterRegionSummariesV2(map,fs);
  mountWaterPipeFlowV2(map,fs,pipeIssues);
  map.on('moveend zoomend', () => waterCaptureMapV2(map));
  requestAnimationFrame(() => {if (document.getElementById('v2-water-map') === target && map.getContainer().isConnected) map.invalidateSize({pan: false});});
}

function waterCaptureMapV2(map) {
  if (!map || !map._loaded) return;
  const center = map.getCenter();
  state.waterMapView = {center: [center.lat, center.lng], zoom: map.getZoom()};
}

function handleWaterV2(action, el) {
  if (!action.startsWith('v2-water-')) return false;
  waterStateV2();
  const selected = waterSelectedCaseV2();
  if (action === 'v2-water-sop') {
    const id = el?.dataset.caseId || selected?.id;
    if (id) {
      waterCaptureMapV2(maps.find(map => map._waterV2));
      state.waterIncident = id;
      openCaseSop(id, 'water');
    }
  } else if (action === 'v2-water-case') {
    const c = waterCasesV2().find(c => c.id === el?.dataset.caseId);
    if (c) {
      state.waterIncident = c.id;
      state.waterLayers.incidents = true;
      const issues = waterPipeIssuesV2(waterSourceFeaturesV2());
      const issue = [...issues.values()].find(x=>x.events.some(e=>e.id===c.id));
      state.waterSelectedAsset = issue?.feature.properties.uid || null;
      const position = issue ? waterIssueMarkerPositionV2(c,issues) : c.coords;
      if (state.waterCommandZone !== '전체' && state.waterCommandZone !== c.area) state.waterCommandZone = c.area;
      if (Array.isArray(position) && position.length === 2 && position.every(Number.isFinite)) {
        state.waterMapView = {center: [...position], zoom: 15};
        state.waterMapTarget = {view: state.waterMapView};
      }
      render();
    }
  } else if (action === 'v2-water-issue-fit') {
    const map = maps.find(m => m._waterV2);
    const issue = map?._waterPipeIssues?.get(el.dataset.assetId);
    if (issue) {
      const bounds = L.geoJSON(issue.feature).getBounds();
      const control = document.getElementById('v2-water-admin-control');
      map.closePopup();
      map.fitBounds(bounds,{paddingTopLeft:[control?.open?control.offsetWidth+30:35,50],paddingBottomRight:[40,50],maxZoom:17});
    }
  } else if (action === 'v2-water-region') {
    state.waterCommandZone = state.waterCommandZone === el?.dataset.zone ? '전체' : el?.dataset.zone || '전체';
    waterResetRegionSelectionV2();
    render();
  } else if (action === 'v2-water-fit') {
    maps.find(m => m._waterV2)?._waterFit?.();
  } else if (action === 'v2-water-analysis') {
    state.zone = state.waterCommandZone;
    state.analysisZone = ['Gadong', 'Lambak A', 'Lambak B'].includes(state.waterCommandZone) ? state.waterCommandZone : '전체';
    go('water-analysis');
  } else if (action === 'v2-water-history') {
    const f = (gis.features || []).find(f => f.properties.uid === state.waterSelectedAsset);
    state.zone = f?.properties.zone || state.waterCommandZone;
    state.kind = 'all';
    state.asset = f?.properties.kind === 'zone' ? null : state.waterSelectedAsset;
    go('water-assets');
  } else if (action === 'v2-water-source') {
    const p = (gis.features || []).find(f => f.properties.uid === state.waterSelectedAsset)?.properties;
    modal('원천 GIS 정보', `<div class="modal-meta">제공 GIS · 원천 기록</div>${p ? `<dl class="definition-list"><dt>자료명</dt><dd>${esc(p.name)}</dd><dt>원천 레이어</dt><dd>${esc(p.sourceLayer)}</dd><dt>원천 FID</dt><dd>${esc(p.sourceFid)}</dd><dt>원천 지역</dt><dd>${esc(p.zone)}</dd></dl>` : ''}<p class="w2-source-description">WGS 84 원천 좌표로 표시합니다. 누수 11건은 제공 당시의 과거 이력이며 현재 발생 중인 경보가 아닙니다. 실제 압력·유량, 최신 수리 상태와 연관 이벤트는 별도 확인이 필요합니다.</p>`);
  } else return false;
  return true;
}

function changeWaterV2(el) {
  if (!el?.id?.startsWith('v2-water-')) return false;
  waterStateV2();
  if (el.id === 'v2-water-flow') {
    state.waterShowPipeFlow = el.checked;
    el.closest('label')?.classList.toggle('is-on', el.checked);
    maps.find(map => map._waterV2)?._waterPipeFlow?.update();
    return true;
  }
  if (el.id === 'v2-water-zone') {
    state.waterCommandZone = el.value;
    waterResetRegionSelectionV2();
  } else if (el.id === 'v2-water-admin-district') {
    state.waterAdminDistrict = el.value;
    state.waterAdminMukim = '전체';
    waterResetRegionSelectionV2();
  } else if (el.id === 'v2-water-admin-mukim') {
    state.waterAdminMukim = el.value;
    if (el.value !== '전체') state.waterAdminDistrict = adminMukimById(el.value)?.properties.district_id || state.waterAdminDistrict;
    waterResetRegionSelectionV2();
  } else if (el.id === 'v2-water-admin-district-layer') {
    waterCaptureMapV2(maps.find(map => map._waterV2));
    state.waterShowDistricts = el.checked;
  } else if (el.id === 'v2-water-admin-mukim-layer') {
    waterCaptureMapV2(maps.find(map => map._waterV2));
    state.waterShowMukims = el.checked;
  } else if (el.id === 'v2-water-pressure-demo') state.waterShowDemoPressure = el.checked;
  else if (el.id.startsWith('v2-water-layer-')) {
    const key = el.id.slice('v2-water-layer-'.length);
    if (!Object.hasOwn(state.waterLayers, key)) return false;
    state.waterLayers[key] = el.checked;
  } else return false;
  render();
  return true;
}
