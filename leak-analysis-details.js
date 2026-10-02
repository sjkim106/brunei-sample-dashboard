'use strict';

// Read-only drilldowns. Source records and example observations remain separate.
const leakAnalysisDetailTabs = [
  ['observations', '유량·압력·CP'], ['history', '누수 이력'],
  ['network', '관망·센서'], ['labels', '학습 라벨'],
];

function leakAnalysisSourceData() {
  return typeof waterAnalysisSource === 'object' && waterAnalysisSource
    ? waterAnalysisSource : { metadata:{}, leaks:[], assets:[] };
}
function leakAnalysisDetailFeatures(kind) {
  const zone = state.leakDetailContext.zone;
  return (gis.features || []).filter(f => (!kind || kind.includes(f.properties.kind)) &&
    (zone === '전체' || f.properties.zone === zone));
}
function leakAnalysisPresent(value) {
  return value !== null && value !== undefined &&
    !['', 'null', 'unknown', 'not specified'].includes(String(value).trim().toLowerCase());
}
function leakAnalysisValue(value, suffix='') {
  return leakAnalysisPresent(value) ? esc(String(value)) + suffix : '<span class="lad-missing">미확보</span>';
}
function leakAnalysisDetailPoints() {
  if (!state.analysisDemo || typeof v2AnalysisFixtures === 'undefined') return [];
  return v2AnalysisFixtures.filter(p => state.leakDetailContext.zone === '전체' || p.zone === state.leakDetailContext.zone);
}
function leakAnalysisDetailPoint() {
  const points = leakAnalysisDetailPoints();
  return points.find(p => p.id === state.leakDetailContext.pointId) || points[0] || null;
}
function leakAnalysisBnt(value, dateOnly=false) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '미확보';
  const options = { timeZone:'Asia/Brunei', year:'numeric', month:'2-digit', day:'2-digit' };
  if (!dateOnly) Object.assign(options, { hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
  return new Intl.DateTimeFormat('sv-SE', options).format(date);
}
function leakAnalysisCoordinates(feature) {
  const coords = feature?.geometry?.type === 'Point' ? feature.geometry.coordinates : null;
  return coords?.length >= 2 && coords.slice(0,2).every(Number.isFinite)
    ? `${coords[1].toFixed(6)}, ${coords[0].toFixed(6)}` : null;
}
function leakAnalysisPill(label, value, detail='') {
  return `<div class="lad-stat"><span>${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`;
}
function leakAnalysisSection(title, detail='') {
  return `<div class="lad-section-head"><h3>${esc(title)}</h3>${detail ? `<span>${esc(detail)}</span>` : ''}</div>`;
}
function leakAnalysisPager(type, page, total, size) {
  if (total <= size) return '';
  const pages = Math.ceil(total / size);
  return `<div class="lad-pagination"><span>${page * size + 1}–${Math.min((page + 1) * size, total)} / ${total.toLocaleString('ko-KR')}</span><div><button type="button" data-action="leak-analysis-page:${type}:${page-1}" ${page === 0 ? 'disabled' : ''} aria-label="이전 목록">이전</button><span>${page + 1} / ${pages}</span><button type="button" data-action="leak-analysis-page:${type}:${page+1}" ${page >= pages - 1 ? 'disabled' : ''} aria-label="다음 목록">다음</button></div></div>`;
}
function leakAnalysisChart(series, key, label, unit, color) {
  const values = series.map(r => r[key]).filter(Number.isFinite);
  if (!values.length) return `<div class="lad-measure"><div class="lad-measure-title"><strong>${label}</strong>${badge('미확보')}</div><div class="lad-chart-empty">${key === 'cp' ? 'CP 정의·단위 확인 필요' : '실측 시계열 미확보'}</div></div>`;
  const latest = values[values.length-1], min = Math.min(...values), max = Math.max(...values);
  const spread = Math.max(max-min, 0.1), lower = min-spread*.15, upper = max+spread*.15;
  const points = series.map((r,i) => Number.isFinite(r[key])
    ? `${(10+i/Math.max(series.length-1,1)*252).toFixed(2)},${(61-(r[key]-lower)/(upper-lower)*49).toFixed(2)}` : null).filter(Boolean);
  const lastPoint=points[points.length-1].split(',');
  return `<div class="lad-measure"><div class="lad-measure-title"><strong>${label}</strong><span>${latest.toFixed(2)} <small>${unit}</small></span></div><svg class="lad-mini-chart" viewBox="0 0 272 72" role="img" aria-label="${label} 선택시각까지 예시 추이. 최저 ${min.toFixed(2)}, 최고 ${max.toFixed(2)} ${unit}"><path d="M10 61H262 M10 12H262" class="lad-chart-grid"/><polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><circle cx="${lastPoint[0]}" cy="${lastPoint[1]}" r="2.5" fill="${color}"/></svg><div class="lad-chart-range"><span>최저 ${min.toFixed(2)}</span><span>최고 ${max.toFixed(2)} ${unit}</span></div></div>`;
}
function leakAnalysisObservations() {
  const context = state.leakDetailContext, point = leakAnalysisDetailPoint(), points = leakAnalysisDetailPoints();
  context.pointId = point?.id || null;
  const allSeries = point && state.analysisDemo && typeof v2AnalysisObservationSeries === 'function' ? v2AnalysisObservationSeries(point) : [];
  const selectedTick = Number.isInteger(state.analysisTick) ? Math.max(0,Math.min(96,state.analysisTick)) : 96;
  const series = allSeries.slice(0,selectedTick+1);
  const pageSize = 8, totalPages = Math.max(1, Math.ceil(series.length/pageSize));
  const page = Math.max(0, Math.min(context.observationPage || 0, totalPages-1));
  context.observationPage = page;
  const rows = [...series].reverse().slice(page*pageSize, (page+1)*pageSize);
  return `<div class="lad-point-bar"><label for="leak-analysis-point">점검지점<select id="leak-analysis-point" ${points.length ? '' : 'disabled'}>${points.length ? points.map(p => `<option value="${esc(p.id)}" ${p.id === point?.id ? 'selected' : ''}>${esc(p.zone)} · ${esc(p.name)}</option>`).join('') : '<option>실제 센서 등록자료 미확보</option>'}</select></label><div>${state.analysisDemo ? badge('예시 데이터','amber') : badge('실측 미확보')}${point ? `<span>${esc(point.id)} · ${point.at.map(v => v.toFixed(5)).join(', ')}</span>` : '<span>Flow · Pressure · CP 실측 연결 대기</span>'}</div></div>
    <div class="lad-measures">${leakAnalysisChart(series,'flow','유량 (Flow)','m³/h','#56bde2')}${leakAnalysisChart(series,'pressure','압력 (Pressure)','bar','#66cfb0')}${leakAnalysisChart(series,'cp','CP','','#9f9ee5')}</div>
    <p class="lad-note">${series.length ? `24시간 조회 범위 중 선택시각까지 ${series.length}개 시점 · 15분 간격 · BNT (UTC+8). 유량·압력은 예시 데이터입니다.` : '실제 유량·압력·CP 관측값과 계측시각은 미확보 상태입니다.'} CP의 의미·단위는 확인 후 반영합니다.</p>
    ${leakAnalysisSection('15분 관측자료',series.length ? `${leakAnalysisBnt(series[0].timestamp)} — ${leakAnalysisBnt(series[series.length-1].timestamp)}` : '계측시각 · 지점 · 측정항목')}
    <div class="lad-table-wrap"><table class="lad-table lad-observation-table"><thead><tr><th>시각 (BNT)</th><th>유량 <small>m³/h</small></th><th>압력 <small>bar</small></th><th>CP <small>단위 미확정</small></th><th>자료 구분</th></tr></thead><tbody>${rows.length ? rows.map(row => `<tr><td class="lad-mono">${esc(leakAnalysisBnt(row.timestamp))}</td><td>${Number.isFinite(row.flow) ? row.flow.toFixed(2) : '미확보'}</td><td>${Number.isFinite(row.pressure) ? row.pressure.toFixed(2) : '미확보'}</td><td><span class="lad-missing">미확보</span></td><td>예시 데이터</td></tr>`).join('') : '<tr><td colspan="5" class="lad-empty-row">관측자료가 연결되면 15분 시계열을 표시합니다.</td></tr>'}</tbody></table></div>${leakAnalysisPager('observations',page,series.length,pageSize)}
    <div class="lad-callout">${icon('info')}<span>예시 점검지점 ID는 실제 센서 ID와 별개입니다. 원천 누수 이력과 연결된 관로·센서 매핑은 미확보 상태입니다.</span></div>`;
}
function leakAnalysisHistory() {
  const features = leakAnalysisDetailFeatures(['leak']), source = leakAnalysisSourceData();
  const details = new Map((source.leaks || []).map(row => [row.uid,row]));
  const rows = features.map(feature => ({ feature, record:details.get(feature.properties.uid) || {} }));
  const pending = rows.filter(({feature}) => feature.properties.repairStatus === 'Pending').length;
  const completed = rows.filter(({feature}) => feature.properties.repairStatus === 'Leak repaired').length;
  return `<div class="lad-stats">${leakAnalysisPill('제공 누수 이력',features.length+'건','선택 구역의 원천 기록')}${leakAnalysisPill('원천상 미수리',pending+'건','현재 현장 상태는 미확인')}${leakAnalysisPill('원천상 수리 완료',completed+'건','시작·종료 시각 미확보')}</div>
    <p class="lad-note">발견일·완료일은 원천 날짜입니다. 실제 누수 시작시각과 수리 완료시각은 확인되지 않아 15분 누수 구간으로 변환할 수 없습니다.</p>
    ${leakAnalysisSection('발견·복구·위치 이력','원천 상태와 날짜를 함께 확인')}
    <div class="lad-table-wrap"><table class="lad-table lad-history-table"><thead><tr><th>이력 · 구역</th><th>발견일 / 누수 시작</th><th>수리 완료일 / 상태</th><th>위도, 경도 <small>WGS 84</small></th><th>원천</th></tr></thead><tbody>${rows.length ? rows.map(({feature,record}) => {
      const p = feature.properties, repair = p.repairStatus === 'Pending' ? '원천상 미수리' : p.repairStatus === 'Leak repaired' ? '원천상 수리 완료' : '상태 미확보';
      return `<tr><td><strong>${esc(p.zone)} · FID ${esc(p.sourceFid)}</strong><small>이벤트 ID ${leakAnalysisValue(record.sourceEventId)}</small></td><td>${leakAnalysisValue(record.detectedDate)}<small>시작시각 미확보 · 신고시각 미확보</small></td><td>${leakAnalysisValue(record.completedDate)}<small>${badge(repair,p.repairStatus === 'Pending' ? 'amber' : 'teal')}${record.dateStatusConflict ? '<span class="lad-conflict">상태·완료일 불일치</span>' : ''}</small></td><td class="lad-mono">${leakAnalysisValue(leakAnalysisCoordinates(feature))}<small>발생 위치 · 원천 점 좌표</small></td><td>${button('속성 보기','leak-analysis-source:'+encodeURIComponent(p.uid),'small ghost','file')}</td></tr>`;
    }).join('') : '<tr><td colspan="5" class="lad-empty-row">이 구역으로 분류된 원천 누수 이력이 없습니다. 정상 상태를 의미하지 않습니다.</td></tr>'}</tbody></table></div>
    <div class="lad-callout">${icon('info')}<span>원천 지역이 ‘Lambak’인 이력은 A/B로 임의 배정하지 않습니다. ‘전체’ 또는 ‘Lambak · A/B 미구분’에서 조회합니다. 날짜·상태 불일치는 원문 확인이 필요합니다.</span></div>`;
}
function leakAnalysisNetwork() {
  const features = leakAnalysisDetailFeatures(['pipe','connection']), source = leakAnalysisSourceData();
  const records = new Map((source.assets || source.pipes || []).map(row => [row.uid,row]));
  const pageSize = 6, context = state.leakDetailContext;
  const page = Math.max(0,Math.min(context.networkPage || 0,Math.max(0,Math.ceil(features.length/pageSize)-1)));
  context.networkPage = page;
  const scoped = features.slice(page*pageSize,(page+1)*pageSize);
  const years = features.filter(f => Number.isFinite(records.get(f.properties.uid)?.installationYear)).length;
  return `<div class="lad-stats">${leakAnalysisPill('관로·연결관',features.length.toLocaleString('ko-KR')+'개','제공 GIS 도형')}${leakAnalysisPill('설치연도 확보',years.toLocaleString('ko-KR')+'개','미기재·0은 미확보 처리')}${leakAnalysisPill('센서 등록·노드 연결','미확보','ID·유형·좌표·연결 노드')}</div>
    ${leakAnalysisSection('관망 GIS','관로 ID · DMA · 제원 · 노드 연결')}
    <div class="lad-table-wrap"><table class="lad-table lad-network-table"><thead><tr><th>관로 ID · DMA</th><th>길이 <small>m</small></th><th>구경 <small>원문 단위 미확인</small></th><th>관종</th><th>설치연도 / 경과연수</th><th>연결 노드 <small>시점 → 종점</small></th><th>원천</th></tr></thead><tbody>${scoped.length ? scoped.map(f => {
      const p=f.properties, r=records.get(p.uid) || {}, year=r.installationYear;
      return `<tr><td><strong>${leakAnalysisValue(r.sourceAssetId)}</strong><small>${esc(p.zone)} · ${p.kind === 'connection' ? '연결관' : '관로'} · FID ${esc(p.sourceFid)}</small></td><td>${Number.isFinite(r.lengthM) ? r.lengthM.toFixed(1) : '<span class="lad-missing">미확보</span>'}</td><td>${leakAnalysisValue(r.uid ? r.diameter : p.diameter === 0 ? null : p.diameter)}</td><td>${leakAnalysisValue(r.uid ? r.material : p.material)}</td><td>${leakAnalysisValue(year)}<small>경과연수 미확정</small></td><td>${leakAnalysisValue(r.fromNodeId)} → ${leakAnalysisValue(r.toNodeId)}</td><td>${button('속성','leak-analysis-source:'+encodeURIComponent(p.uid),'small ghost','file')}</td></tr>`;
    }).join('') : '<tr><td colspan="7" class="lad-empty-row">선택 구역의 관로·연결관 자료가 없습니다.</td></tr>'}</tbody></table></div>${leakAnalysisPager('network',page,features.length,pageSize)}
    <p class="lad-note">관로 ID는 원천 AssetID, DMA는 원천 지역 분류입니다. 길이는 원천 도형을 EPSG:32650으로 변환해 계산했습니다. 구경 단위·설치일과 관망 노드 연결은 확인이 필요합니다.</p>
    ${leakAnalysisSection('센서 등록정보','실제 센서와 관망 노드 연결')}
    <div class="lad-table-wrap"><table class="lad-table"><thead><tr><th>센서 ID</th><th>유형</th><th>설치 좌표</th><th>연결 관망 노드</th></tr></thead><tbody><tr><td colspan="4" class="lad-empty-row">센서 등록자료 미확보 · Flow / Pressure / CP 유형, 설치 위치와 노드 연결 확인 필요</td></tr></tbody></table></div>`;
}
function leakAnalysisLabels() {
  return `<div class="lad-label-status">${badge('학습 라벨 미확보','amber')}<h3>15분 구간별 누수 정답을 준비합니다.</h3><p>발견일과 수리 완료일만으로 실제 누수 구간을 확정할 수 없습니다. 현장 검증과 센서·DMA 연결 후 라벨을 부여합니다.</p></div>
    <div class="lad-label-key"><div><strong>1</strong><span>누수</span><small>해당 15분 구간의 누수 확인</small></div><div><strong>0</strong><span>정상</span><small>해당 구간의 정상 상태 검증</small></div><div><strong>unknown</strong><span>미확정</span><small>근거·기간·매핑이 부족한 구간</small></div></div>
    ${leakAnalysisSection('학습자료 구성','형식 정의 · 생성된 라벨 0건')}
    <div class="lad-table-wrap"><table class="lad-table lad-contract-table"><thead><tr><th>필드</th><th>내용</th><th>확보 상태</th></tr></thead><tbody><tr><td><code>timestamp</code></td><td>15분 구간 시작시각 · BNT (UTC+8)</td><td>${badge('시각 미확보')}</td></tr><tr><td><code>dma</code></td><td>검증된 급수구역 ID</td><td>${badge('GIS 분류 확보 · 연결 검증 필요','amber')}</td></tr><tr><td><code>target</code></td><td>1 누수 / 0 정상 / unknown 미확정</td><td>${badge('정답 미확보')}</td></tr><tr><td><code>source_event_id</code></td><td>근거 누수 이벤트 · 원천 기록 식별자</td><td>${badge('이력 확보 · 시간 구간 미연결','amber')}</td></tr><tr><td><code>verification</code></td><td>현장 확인 근거 · 확인시각 · 판정 상태</td><td>${badge('검증자료 미확보')}</td></tr></tbody></table></div>
    <div class="lad-callout lad-callout-amber">${icon('info')}<span>누수 기록이 없다는 이유로 정상(0)을 부여하지 않습니다. 원천 누수 이력과 예시 관측자료를 결합해 학습 라벨을 만들지 않습니다.</span></div>`;
}
function leakAnalysisRenderDetails() {
  const context=state.leakDetailContext;
  const zones=['전체','Gadong','Lambak A','Lambak B','Lambak'];
  const renderers={observations:leakAnalysisObservations,history:leakAnalysisHistory,network:leakAnalysisNetwork,labels:leakAnalysisLabels};
  const body=`<div class="lad-root"><div class="lad-scope"><span>분석 근거와 자료 확보 상태</span><label for="leak-analysis-zone">원천 지역<select id="leak-analysis-zone">${zones.map(zone=>`<option value="${esc(zone)}" ${zone===context.zone?'selected':''}>${zone==='Lambak'?'Lambak · A/B 미구분':zone}</option>`).join('')}</select></label></div><div class="lad-tabs" role="tablist" aria-label="누수 분석 상세 항목">${leakAnalysisDetailTabs.map(([id,label])=>`<button type="button" id="lad-tab-${id}" role="tab" aria-selected="${context.tab===id}" aria-controls="lad-panel" class="${context.tab===id?'is-active':''}" data-action="leak-analysis-tab:${id}">${label}</button>`).join('')}</div><section id="lad-panel" role="tabpanel" aria-labelledby="lad-tab-${context.tab}">${renderers[context.tab]()}</section></div>`;
  modal('누수 분석 상세',body,button('닫기','close-modal'),true);
  document.querySelector('#dialog').classList.add('lad-dialog');
}
function leakAnalysisOpenDetails({zone='전체',pointId=null,tab='observations'}={}) {
  const validZones=['전체','Gadong','Lambak A','Lambak B','Lambak'];
  state.leakDetailContext={zone:validZones.includes(zone)?zone:'전체',pointId,
    tab:leakAnalysisDetailTabs.some(([id])=>id===tab)?tab:'observations',observationPage:0,networkPage:0};
  leakAnalysisRenderDetails();
}
function leakAnalysisShowSource(uid) {
  const feature=(gis.features || []).find(f=>f.properties.uid===uid);
  if (!feature) return;
  const p=feature.properties, source=leakAnalysisSourceData();
  const record=[...(source.leaks || []),...(source.assets || source.pipes || [])].find(row=>row.uid===uid);
  const entries=Object.entries(record?.raw || {});
  const meta=[['원천 레이어',p.sourceLayer],['원천 FID',p.sourceFid],['식별자',p.uid],['원천 지역',p.zone],[p.kind==='leak'?'이벤트 ID':'관로 ID',p.kind==='leak'?record?.sourceEventId:record?.sourceAssetId],['발생 좌표 (위도, 경도)',leakAnalysisCoordinates(feature)]];
  const body=`<div class="lad-root"><p class="lad-note">제공 GIS의 원천 속성입니다. 날짜와 수리 상태는 기록 당시 값이며, 현재 상태는 확인이 필요합니다.${p.kind==='leak'?' 원천 pressure는 단위 미확인의 이벤트 속성입니다. 센서 압력 시계열과 별개입니다.':''}</p><dl class="lad-source-meta">${meta.filter(([label,value])=>label!=='발생 좌표 (위도, 경도)' || value).map(([label,value])=>`<dt>${esc(label)}</dt><dd>${leakAnalysisValue(value)}</dd>`).join('')}</dl>${record?.dateStatusConflict?'<div class="lad-callout lad-callout-amber"><span>수리 상태는 Pending이지만 완료일이 기재되어 있습니다. 원천 상태와 날짜를 함께 확인해야 합니다.</span></div>':''}${leakAnalysisSection('원천 속성값','분석 관련 항목')}<div class="lad-table-wrap"><table class="lad-table"><thead><tr><th>원천 필드명</th><th>원천 값</th></tr></thead><tbody>${entries.length?entries.map(([key,value])=>`<tr><td><code>${esc(key)}</code></td><td>${value===null?'<span class="lad-missing">null</span>':esc(typeof value==='object'?JSON.stringify(value):String(value))}</td></tr>`).join(''):Object.entries(p).map(([key,value])=>`<tr><td><code>${esc(key)}</code></td><td>${esc(String(value))}</td></tr>`).join('')}</tbody></table></div><p class="lad-note">표의 값은 내보낸 원천 속성을 그대로 표시합니다. ‘null’, ‘UNKNOWN’, 0 등의 원문은 항목별 의미 확인이 필요합니다.</p></div>`;
  modal('누수 분석 · 원천 속성',body,button('상세로 돌아가기','leak-analysis-source-back','','chevron')+button('닫기','close-modal'),true);
  document.querySelector('#dialog').classList.add('lad-dialog');
}

document.addEventListener('click',event=>{
  const element=event.target.closest?.('[data-action]'), action=element?.dataset.action || '';
  if (!action.startsWith('leak-analysis-')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (action==='leak-analysis-source-back') { leakAnalysisRenderDetails(); return; }
  if (action.startsWith('leak-analysis-source:')) { leakAnalysisShowSource(decodeURIComponent(action.slice('leak-analysis-source:'.length))); return; }
  if (!state.leakDetailContext) return;
  if (action.startsWith('leak-analysis-tab:')) {
    const tab=action.slice('leak-analysis-tab:'.length);
    if (!leakAnalysisDetailTabs.some(([id])=>id===tab)) return;
    state.leakDetailContext.tab=tab;
    leakAnalysisRenderDetails();
    document.querySelector(`#lad-tab-${tab}`)?.focus();
  } else if (action.startsWith('leak-analysis-page:')) {
    const [type,page]=action.slice('leak-analysis-page:'.length).split(':');
    if (!['observations','network'].includes(type) || !Number.isInteger(Number(page))) return;
    state.leakDetailContext[type==='observations'?'observationPage':'networkPage']=Math.max(0,Number(page));
    leakAnalysisRenderDetails();
  }
},true);
document.addEventListener('change',event=>{
  const element=event.target;
  if (!['leak-analysis-point','leak-analysis-zone'].includes(element.id) || !state.leakDetailContext) return;
  event.stopImmediatePropagation();
  const context=state.leakDetailContext;
  if (element.id==='leak-analysis-zone') { context.zone=element.value; context.pointId=null; context.networkPage=0; }
  else context.pointId=element.value;
  context.observationPage=0;
  leakAnalysisRenderDetails();
  document.getElementById(element.id)?.focus();
},true);
