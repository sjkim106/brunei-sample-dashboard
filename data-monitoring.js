'use strict';

// Data readiness is separate from current events. These are known integration
// states, not synthetic health checks or a live availability measurement.
function dataMonitoringLeakRequirements() {
  const source = typeof waterAnalysisSource === 'object' ? waterAnalysisSource : {leaks:[],assets:[]};
  const features = gis.features || [], leaks = source.leaks || [], assets = source.assets || [];
  const pipeCount = features.filter(f => ['pipe','connection'].includes(f.properties.kind)).length;
  const leakCount = features.filter(f => f.properties.kind === 'leak').length;
  const detectedCount = leaks.filter(row => row.detectedDate).length;
  const completedCount = leaks.filter(row => row.completedDate).length;
  const installCount = assets.filter(row => Number.isFinite(row.installationYear)).length;
  const rows = [
    {name:'유량·압력·CP', priority:'높음', status:'미확보', color:'gray', detail:'15분 실측 시계열 미확보 · CP 정의·단위 확인 필요', tab:'observations'},
    {name:'누수 발생·복구', priority:'높음', status:'일부 확보', color:'amber', detail:`원천 ${leakCount}건 · 발견일 ${detectedCount}건 · 완료일 ${completedCount}건 · 시작·종료 시각 미확보`, tab:'history'},
    {name:'학습 라벨', priority:'높음', status:'미확보', color:'gray', detail:'15분별 1 누수 / 0 정상 / unknown 미확정 · 검증된 라벨 미확보', tab:'labels'},
    {name:'관망 GIS', priority:'중간', status:'일부 확보', color:'amber', detail:`관로·연결관 ${fmt(pipeCount)}개 · 설치연도 ${installCount}개 · 노드 연결 미확보`, tab:'network'},
    {name:'센서 위치', priority:'중간', status:'미확보', color:'gray', detail:'실제 센서 ID·유형·설치 좌표·연결 노드 미확보', tab:'network'},
  ];
  return `<section class="dm-section" aria-labelledby="dm-leak-data-title"><div class="dm-section-title"><h2 id="dm-leak-data-title">누수 분석 데이터</h2><span>요청 항목과 실제 확보 범위</span></div><div class="panel table-scroll dm-catalog"><table><thead><tr><th>자료 구분</th><th>우선순위</th><th>확보 상태</th><th>현재 범위</th><th></th></tr></thead><tbody>${rows.map(row => `<tr><td><strong>${row.name}</strong></td><td>${row.priority}</td><td>${badge(row.status,row.color)}</td><td>${row.detail}</td><td><button type="button" class="btn small" data-action="v2-analysis-${row.tab}" aria-label="${row.name} 자료 상세">상세</button></td></tr>`).join('')}</tbody></table></div><p class="dm-panel-note">누수 발생·복구의 날짜와 관망 GIS는 제공 원천에서 확인했습니다. 실제 관측자료·검증된 학습 라벨은 추가 확보가 필요합니다.</p></section>`;
}

function dataMonitoringPage() {
  const features = gis.features || [];
  const districtFeatures = ndmcDistricts.features || [];
  const mukimFeatures = typeof adminMukims !== 'undefined' ? adminMukims.features || [] : [];
  const historyCount = ndmcHistory.events.filter(e => e.recordKind === 'historical_event').length;
  const planCount = ndmcHistory.events.filter(e => e.recordKind === 'mitigation_plan').length;
  const countKind = kind => features.filter(f => f.properties.kind === kind).length;
  const assets = features.filter(f => !['zone', 'leak'].includes(f.properties.kind)).length;
  const zones = [...new Set(features.map(f => f.properties.zone || '미분류'))].sort((a, b) => a.localeCompare(b));
  const weatherStatus=typeof weatherConnection==='function'?weatherConnection():{label:'조회 대기',color:'gray'};
  const connections = [
    {name:'Open-Meteo 기상 API',icon:'cloud',status:weatherStatus.label,color:weatherStatus.color,description:'브루나이 4개 대표 지점 · 현재 기상·24시간·7일 예보',link:'<a class="dm-text-link" href="/weather">기상 정보 보기</a>'},
    {name: 'BruneiWX 기상 API', icon: 'cloud', status: '미연동', description: '안내 메일·요청서 확보 · 정상 응답 미확보', link: '<button class="dm-text-link" data-action="weather-status">확보 내역 확인</button>'},
    {name: '수위·압력·유량 센서', icon: 'chart', status: '미연동', description: '실측값·갱신 시각·장비 상태 확인 자료 없음', link: '<a class="dm-text-link" href="/river">관측 화면 보기</a>'},
    {name: 'CCTV 영상', icon: 'camera', status: '미연동', description: '카메라 그룹 설정·영상 영역 구성 완료 · 실제 영상 미연동', link: '<a class="dm-text-link" href="/river">수위 보기</a>'},
    {name: '이벤트·현장 조치 저장', icon: 'database', status: '브라우저 저장', description: '현재 브라우저에 저장 · 서버 DB 미연동', link: '<a class="dm-text-link" href="/events">이벤트 관리 보기</a>'},
  ];
  const tableRows = zones.map(zone => {
    const rows = features.filter(f => (f.properties.zone || '미분류') === zone);
    const facilities = rows.filter(f => !['zone', 'leak'].includes(f.properties.kind)).length;
    const leaks = rows.filter(f => f.properties.kind === 'leak').length;
    const boundaries = rows.filter(f => f.properties.kind === 'zone').length;
    return `<tr><th scope="row">${esc(zone)}${zone === 'Lambak' ? '<small>A/B 미구분</small>' : ''}</th><td>${fmt(facilities)}</td><td>${fmt(leaks)}</td><td>${fmt(boundaries)}</td><td><strong>${fmt(rows.length)}</strong></td></tr>`;
  }).join('');
  const districtRows = districtFeatures.map(f => {
    const p = f.properties;
    const count = mukimFeatures.filter(m => m.properties.district_id === p.district_id).length;
    return `<div><span>${esc(p.name_ko || p.name_en || p.district_id)}<small>${esc(p.name_en || p.district_id)}</small></span><strong>${count}<small>무킴</small></strong></div>`;
  }).join('');
  const sourceRows = sources.map((s, i) => `<tr><td><strong>${esc(s[0])}</strong><span class="label-sub">${esc(s[1])}</span></td><td>${badge(s[3])}</td><td>${esc(s[2])}</td><td>${badge(s[4], s[5])}</td><td><button class="btn small" data-source="${i}" aria-label="${esc(s[0])} 상세">상세</button></td></tr>`).join('');

  return `<div class="dm-page">${title('데이터·연동', '원천자료의 확보 범위와 관측·업무 데이터의 연결 상태를 확인합니다.')}${opsSubnav('observations')}
    <section class="dm-section" aria-labelledby="dm-connection-title">
      <div class="dm-section-title"><h2 id="dm-connection-title">연동 상태</h2><span>현재 시안의 연결 여부 · 자동 상태 점검 미연동</span></div>
      <div class="dm-connections">${connections.map(c => `<article class="panel dm-connection"><div class="dm-connection-top"><span class="dm-symbol">${icon(c.icon)}</span>${badge(c.status, c.color || (c.status === '브라우저 저장' ? 'amber' : 'gray'))}</div><h3>${c.name}</h3><p>${c.description}</p>${c.link}</article>`).join('')}</div>
    </section>
    ${dataMonitoringLeakRequirements()}
    <section class="dm-section" aria-labelledby="dm-source-title">
      <div class="dm-section-title"><h2 id="dm-source-title">확보 데이터</h2><span>파일 기반 자료 · 실시간 운영 상태와 별도</span></div>
      <div class="dm-source-summary">
        <article class="panel dm-source-card"><div>${icon('layers')}<span>수도시설 GIS</span>${badge('제공 자료', 'teal')}</div><strong>${fmt(features.length)}<small>개 도형</small></strong><p>시설 ${fmt(assets)} · 누수 이력 ${countKind('leak')} · 급수구역 ${countKind('zone')}</p><a class="dm-text-link" href="/water-assets">시설·누수 이력 조회</a></article>
        <article class="panel dm-source-card"><div>${icon('pin')}<span>행정경계 GIS</span>${badge('참고 경계', 'blue')}</div><strong>${districtFeatures.length}<small>개 구</small><span> / </span>${mukimFeatures.length}<small>개 무킴</small></strong><p>GADM 4.1 · 경계 기준연도 미제공</p><a class="dm-text-link" href="assets/admin-mukims.geojson" target="_blank" rel="noopener">무킴 경계 데이터 보기</a></article>
        <article class="panel dm-source-card"><div>${icon('file')}<span>NDMC 과거 자료</span>${badge('원문 연결', 'teal')}</div><strong>${historyCount}<small>건의 이벤트</small></strong><p>연결 신고 ${typeof dhAllReports==='function'?dhAllReports().length:0}건 · 예방계획 ${planCount}건 · 정책·절차 포함 ${ndmcHistory.sources.length}개 문서</p><a class="dm-text-link" href="/disaster-history">과거 이벤트 조회</a></article>
      </div>
      <div class="dm-source-grid">
        ${opsSection('구역별 원천 현황', `<div class="table-scroll dm-region-table"><table><thead><tr><th>원천 지역</th><th>시설</th><th>누수 이력</th><th>급수 도형</th><th>합계</th></tr></thead><tbody>${tableRows || '<tr><td colspan="5">수도 GIS를 불러오지 못했습니다.</td></tr>'}</tbody><tfoot><tr><th>합계</th><td>${fmt(assets)}</td><td>${countKind('leak')}</td><td>${countKind('zone')}</td><td>${fmt(features.length)}</td></tr></tfoot></table></div><p class="dm-panel-note">원천 파일의 지역 분류입니다. 행정구역·무킴 소속과 일치한다고 확정하지 않으며, Lambak 자료는 A/B로 임의 분할하지 않습니다.</p>`, '<span class="ops-muted">수도 GIS 전체</span>')}
        ${opsSection('구·무킴 경계', `<div class="dm-district-counts">${districtRows || '<p>구 경계 자료를 불러오지 못했습니다.</p>'}</div><p class="dm-panel-note">구 선택 아래에서 무킴을 선택할 수 있습니다. 지도 경계와 이벤트 좌표의 공간 관계는 참고 경계로 계산하며, 원천 주소를 덮어쓰지 않습니다.</p><div class="dm-source-links"><a href="assets/ndmc-districts.geojson" target="_blank" rel="noopener">구 경계</a><a href="assets/admin-mukims.geojson" target="_blank" rel="noopener">무킴 경계</a><a href="https://gadm.org/license.html" target="_blank" rel="noopener">GADM 사용 조건</a></div>`, badge('GADM 4.1', 'blue'))}
      </div>
    </section>
    ${opsSection('원천자료 목록', `<div class="table-scroll dm-catalog"><table><thead><tr><th>자료명</th><th>분류</th><th>확보 범위</th><th>검토 상태</th><th></th></tr></thead><tbody>${sourceRows}</tbody></table></div>`, `<span class="ops-muted">${sources.length}개 자료 묶음 · 행정경계 별도</span>`)}
    <details class="panel dm-quality"><summary>${icon('info')}출처·품질 확인 사항<span>4개 항목</span></summary><div class="dm-quality-grid"><div><h3>수도 GIS 변환</h3><p>원천 좌표계를 EPSG:4326으로 변환했습니다. 위치 이동·중복 삭제 없이 원천 FID와 레이어를 유지합니다. 누수 상태는 제공 당시 기록입니다.</p><a class="dm-text-link" href="assets/actual-gis-manifest.json" target="_blank" rel="noopener">변환 근거 보기</a></div><div><h3>행정경계 최신성</h3><p>GADM 4.1의 구·무킴 경계이며, 기준연도는 제공되지 않았습니다. 최신 공식 경계와의 대조 및 운영 사용 조건 확인이 필요합니다.</p></div><div><h3>주요 건물 GIS</h3><p>GEOP 건물 자료는 수도시설 GIS와 별도 자료입니다. 형상 오류 2건과 동일 도형 4쌍을 정비 검토 항목으로 관리합니다.</p></div><div><h3>과거 재난 문서</h3><p>Tutong 홍수 보고서의 구호 필요 주택은 요약 177동과 상세 합계 183동이 다릅니다. 원문 수치와 검토 내용을 함께 유지합니다.</p></div></div></details>
    ${foot('원천자료·연동 상태는 이 화면에서 관리하며, 이벤트별 SOP·담당·조치는 이벤트 상세에서 확인합니다.')}
  </div>`;
}
