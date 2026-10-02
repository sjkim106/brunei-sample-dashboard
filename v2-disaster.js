'use strict';

function disasterV2(){
  const c=caseById(state.disasterIncident),r=caseRun(c.id),related=v2Cases.filter(x=>['하천','재난'].includes(x.type));
  return title('재난 대응 관제','지역 상황과 이벤트, 대응 절차를 같은 화면에서 확인합니다.',button('과거 재난자료','v2-disaster-history','','file')+button('상황 접수','new-event','primary','plus'))+
  disasterTabsV2('command')+
  `<div class="v2-alert-band"><div class="v2-alert-symbol">${icon('alert')}</div><div><div class="inline">${badge('예시 데이터','amber')}<span>${esc(c.id)} · ${esc(c.area)}</span></div><h2>${esc(c.title)}</h2><p>${esc(c.description)}</p></div><span class="v2-alert-time">10.01 ${c.time}<small>브루나이 시간 · UTC+8</small></span></div>
  <div class="v2-kpi-grid">${v2Metric('대응 이벤트',String(related.filter(e=>!caseRun(e.id).closed).length)+'<small>건</small>','예시 데이터 기준','alert')}${v2Metric('대응 인력·장비','—','현장 배치 자료 미확보','users')}${v2Metric('대피 현황','—','대피시설·수용 현황 미확보','building')}${v2Metric('과거 재난 기록',String(ndmcHistory.events.filter(e=>e.recordKind==='historical_event').length)+'<small>건</small>','받은 NDMC 보고서 데이터화','file','teal')}</div>
  <div class="v2-command-grid v2-disaster-grid">
    <div class="v2-command-column">
      ${v2Panel('기상·관측 상황',`<div class="v2-weather-pending">${icon('cloud')}<strong>기상 경보 확인 대기</strong><p>정상 API 응답 미확보</p></div><div class="v2-small-grid"><div><span>강우</span><b>—</b></div><div><span>풍속</span><b>—</b></div></div><div class="v2-panel-actions">${button('기상 상세','go-weather','small','chevron')}</div>`,badge('미연동'))}
      ${v2Panel('관심 지역',`<div class="v2-area-list">${[['Tutong','관측지점 수위 확인','EVT-2026-013'],['Brunei-Muara','침수 제보 확인','EVT-2026-016']].map(([name,desc,id])=>`<button data-action="v2-disaster-select" data-case-id="${id}" class="${id===c.id?'active':''}"><span>${icon('pin')}<strong>${name}</strong></span><small>${desc}</small>${icon('chevron')}</button>`).join('')}</div>`)}
      ${v2Panel('대피시설·주요 시설',`<div class="v2-empty-compact">${icon('building')}<strong>운영 원장 연결 전</strong><p>GEOP 건물 도형을 대피시설이나 수용 인원으로 환산하지 않습니다.</p></div><div class="v2-panel-actions">${button('자료 확인','go-data','small')}</div>`)}
    </div>
    <div class="v2-command-column">
      ${v2Panel('상황 지도',`<div class="v2-disaster-map"><div id="disaster-map-v2" class="map"></div><div class="v2-map-overlay"><strong>${esc(c.area)}</strong><span>이벤트와 지점 위치는 예시입니다</span></div><div class="v2-map-float-actions">${button('전체 이벤트','v2-disaster-fit','small','expand')}${button('과거 기록 지도','v2-disaster-history','small','file')}</div></div><div class="map-legend"><span class="legend-item"><i class="legend-dot"></i>선택 이벤트</span><span class="legend-item"><i class="legend-dot" style="background:#298cbb"></i>다른 이벤트</span><span style="margin-left:auto">실제 재난 경보 아님</span></div>`,badge('예시 위치','amber'),'v2-command-map-panel')}
      ${v2Panel('선택 상황과 관련 관측',`<div class="v2-observation-link"><span class="v2-linked-icon">${icon('river')}</span><div><strong>${c.type==='하천'?'투통 관측지점 A':'현장 확인 근거 수집'}</strong><p>${c.type==='하천'?'지점별 수위 예시와 CCTV 연결 구성을 확인합니다.':'현장 관측·피해·통제 정보는 확인 전입니다.'}</p></div>${button(c.type==='하천'?'하천·CCTV 보기':'현장 확인 SOP',c.type==='하천'?'v2-disaster-river':'v2-disaster-sop','small primary','chevron')}</div>`)}
    </div>
    <div class="v2-command-column">
      ${v2Panel('이벤트 목록',`<div class="v2-case-list">${related.map(e=>caseCardV2(e,e.id===c.id,'v2-disaster-select')).join('')}</div>`,badge(related.length+'건','amber'))}
      ${v2Panel('선택 이벤트의 SOP',`<div class="v2-panel-pad">${caseProgressV2(c.id)}${button('SOP 수행·검토','v2-disaster-sop','primary v2-full','list')}</div>`,button('확대','v2-disaster-sop','small ghost','expand'))}
      ${v2Panel('담당 업무',`<div class="v2-assignment-row">${icon('users')}<div><strong>${esc(c.team)}</strong><span>역할 배정 예시 · 출동 상태 미확인</span></div></div><div class="v2-panel-actions">${button('전파 내용 확인','v2-disaster-notice','small','send')}</div>`)}
    </div>
  </div>
  ${v2Panel('선택 이벤트의 조치 이력',`<div class="v2-timeline-horizontal">${r.audit.slice(0,4).map(a=>`<div><span></span><strong>${esc(String(a.text).replaceAll('사건','이벤트'))}</strong><small>${esc(a.time)}</small></div>`).join('')}</div>`,button('상세 이력','v2-disaster-sop','small ghost','chevron'))}`;
}
function disasterTabsV2(tab){return `<div class="tab-bar v2-domain-tabs"><a href="/disaster" class="tab ${tab==='command'?'active':''}">${icon('grid')}운영 관제 ${badge('예시 데이터','amber')}</a><a href="/disaster-history" class="tab ${tab==='history'?'active':''}">${icon('file')}과거 재난자료 ${badge('원문 기반','teal')}</a><a href="/river" class="tab">${icon('river')}하천·CCTV</a><span class="v2-tab-context">브루나이 재난 관리</span></div>`;}
function mountDisasterV2(){
  const c=caseById(state.disasterIncident),m=createMapV2('disaster-map-v2','disaster',[4.89,114.84],11),points=[];
  for(const e of v2Cases.filter(x=>['하천','재난'].includes(x.type))){points.push(e.coords);const selected=e.id===c.id;L.circleMarker(e.coords,{radius:selected?12:8,weight:3,color:'#fff',fillColor:selected?'#e3a64e':'#298cbb',fillOpacity:1}).addTo(m).bindTooltip(`${esc(e.title)}<br>예시 위치`,{direction:'top'}).on('click',()=>{state.disasterIncident=e.id;render();});}
  m._fit=()=>m.fitBounds(points,{padding:[55,65],maxZoom:12});
  if(!state.disasterMapMounted){m._fit();state.disasterMapMounted=true;}
}

function historicTypeColorV2(type){return {'강풍':'blue','홍수':'teal','산사태':'amber','산불 예방':'gray'}[type]||'blue';}
function historicRangeV2(e){return e.dateStart===e.dateEnd||!e.dateEnd?e.dateStart||'일자 확인 필요':`${e.dateStart} ~ ${e.dateEnd}`;}
function historicFilteredV2(){return ndmcHistory.events.filter(e=>(state.historyHazard==='전체'||e.type===state.historyHazard)&&(state.historyDistrict==='전체'||e.districts.includes(state.historyDistrict))&&(!state.historyQuery||[e.title,e.titleOriginal,e.summary,...e.locations.map(l=>l.name)].join(' ').toLowerCase().includes(state.historyQuery.toLowerCase())));}
function historySelectionV2(){const es=historicFilteredV2();return es.find(e=>e.id===state.historyEvent)||es[0]||null;}
function historicRowV2(e){return `<button class="v2-history-card ${historySelectionV2()?.id===e.id?'active':''}" data-action="v2-history-select" data-history-id="${e.id}"><div class="between">${badge(e.type,historicTypeColorV2(e.type))}<small>${e.recordKind==='mitigation_plan'?'예방 계획':'과거 이벤트'}</small></div><strong>${esc(e.title)}</strong><span>${esc(historicRangeV2(e))}</span><small>${esc(e.districts.join(' · '))}</small><div class="v2-history-card-meta">${icon('file')}원문 ${e.sourcePages?.length||0}개 근거 쪽 ${icon('chevron')}</div></button>`;}
function historyDistrictNamesV2(){return [...new Set(ndmcHistory.events.flatMap(e=>e.districts))].sort();}
function historicalV2(){
  const es=historicFilteredV2(),selected=historySelectionV2(),all=ndmcHistory.events,locations=all.flatMap(e=>e.locations||[]);
  return title('과거 재난자료','받은 보고서의 이벤트·피해·조치와 원문 근거를 지도에서 확인합니다.',button('자료 목록','go-data','','database')+button('데이터 내려받기','v2-history-download','','download'))+disasterTabsV2('history')+
  `<div class="v2-history-intro"><div>${icon('file')}<span><strong>NDMC 제공 문서에서 정리한 과거 기록</strong>현재 대응 상황과 분리하여 조회합니다.</span></div><span>${badge('보고서 전사','teal')} ${badge('대표 위치 표시','amber')}</span></div>
  <div class="v2-history-summary"><div><strong>${all.filter(e=>e.recordKind==='historical_event').length}</strong><span>과거 이벤트 기록</span></div><div><strong>${all.filter(e=>e.recordKind==='mitigation_plan').length}</strong><span>산불 예방계획</span></div><div><strong>${new Set(all.map(e=>e.sourceId)).size}</strong><span>이벤트·계획 문서</span></div><div><strong>${locations.filter(l=>Number.isFinite(l.lat)&&Number.isFinite(l.lng)).length}</strong><span>지도 대표 위치</span></div></div>
  <div class="filter-bar"><label>재난 유형 <select id="v2-history-hazard">${['전체',...new Set(all.map(e=>e.type))].map(x=>`<option ${x===state.historyHazard?'selected':''}>${x}</option>`).join('')}</select></label><label>지역 <select id="v2-history-district">${['전체',...historyDistrictNamesV2()].map(x=>`<option ${x===state.historyDistrict?'selected':''}>${esc(x)}</option>`).join('')}</select></label><input type="search" class="control" id="v2-history-search" value="${esc(state.historyQuery)}" placeholder="이벤트·마을·도로 이름 검색" aria-label="과거 재난 검색"><span class="spacer"></span><span class="subtle">${es.length}건 표시</span></div>
  <div class="v2-history-grid"><section class="panel v2-history-list">${panelHead('문서별 이벤트·계획',badge(es.length+'건'))}<div>${es.map(historicRowV2).join('')||'<div class="v2-empty-compact">검색 조건에 해당하는 자료가 없습니다.</div>'}</div></section>
  <div class="v2-history-center">${v2Panel('과거 재난 위치',`<div class="v2-history-map"><div class="map" id="history-map-v2"></div><div class="v2-map-float-actions">${button('조회 범위','v2-history-fit','small','expand')}</div><div class="v2-map-overlay"><strong>구 단위 대표 위치</strong><span>실제 피해 지점의 좌표가 아닙니다</span></div></div><div class="map-legend"><span class="legend-item"><i class="legend-dot" style="background:#377fc2"></i>보고서의 구 대표점</span><span class="legend-item"><i class="legend-zone"></i>지역 참고 경계</span><span style="margin-left:auto">지점 이동·추정 보정 없음</span></div>`,badge('정밀도 확인','amber'))}
    ${v2Panel('선택 기록에 포함된 지역',selected?historicLocationsV2(selected):'<div class="v2-empty-compact">이벤트를 선택하세요.</div>',`<span class="subtle">${selected?.locations.length||0}개 지역·도로 항목</span>`)}
  </div><section class="panel v2-history-detail">${selected?historicDetailV2(selected):'<div class="v2-empty-compact">표시할 상세 정보가 없습니다.</div>'}</section></div>`;
}
function historicSourceLinkV2(e,page,label){if(!availableSourceDocuments.has(e.sourceId))return `<span class="v2-source-link" title="원문 PDF를 설치하면 열 수 있습니다.">${icon('file')}${esc(label||'원문 '+page+'쪽')} · 원문 미등록</span>`;return `<a class="v2-source-link" target="_blank" rel="noopener" href="${documentUrlV2(e.sourceId,page||1)}">${icon('file')}${esc(label||'원문 '+page+'쪽')}${icon('chevron')}</a>`;}
function historicDetailV2(e){
  const source=ndmcHistory.sources.find(s=>s.id===e.sourceId),metrics=e.metrics||[];
  return `<div class="v2-history-detail-head"><div class="between">${badge(e.recordKind==='historical_event'?'과거 이벤트':'예방 계획',historicTypeColorV2(e.type))}${button('확대 보기','v2-history-expand','small ghost','expand')}</div><h2>${esc(e.title)}</h2><p>${esc(historicRangeV2(e))}</p><small>${esc((e.dateBasis||'원문 기재 기준').replace('dateEnd는','종료일은'))}</small></div><div class="v2-history-detail-body"><p class="v2-history-summary-text">${esc(e.summary)}</p><h3>피해·현황 지표</h3><div class="v2-historical-metrics">${metrics.map(m=>`<div><span>${esc(m.label)}</span><strong>${esc(typeof m.value==='number'?fmt(m.value):m.value)}<small>${esc(m.unit||'')}</small></strong>${m.note?`<p>${esc(m.note)}</p>`:''}${historicSourceLinkV2(e,m.page)}</div>`).join('')||'<p class="subtle">정량 피해 지표 없음</p>'}</div><h3>기록된 조치</h3><ol class="v2-record-actions">${(e.actions||[]).map(a=>`<li><p>${esc(String(a.text).replaceAll('사건','이벤트'))}</p>${historicSourceLinkV2(e,a.page)}</li>`).join('')}</ol>${e.qualityNotes?.length?`<div class="v2-quality-box"><strong>${icon('info')}자료 해석 시 확인</strong>${e.qualityNotes.map(x=>`<p>${esc(typeof x==='string'?x:x.text)}</p>`).join('')}</div>`:''}<h3>근거 문서</h3><p class="v2-source-title">${esc(source?.title||e.titleOriginal)}</p><div class="v2-source-pages">${(e.sourcePages||[]).map(p=>historicSourceLinkV2(e,p,p+'쪽')).join('')}</div></div>`;
}
function historicLocationsV2(e){return `<div class="table-scroll v2-location-table"><table><thead><tr><th>지역·도로</th><th>내용</th><th>지도 위치</th><th>근거</th></tr></thead><tbody>${e.locations.map(l=>`<tr class="${state.historyLocation===l.id?'selected':''}"><td><strong>${esc(l.name)}</strong><small>${esc(l.district||'구 미확인')}${l.districtBasis==='gis_reference'?' · GIS 추정':''}</small></td><td>${(l.impacts||[]).map(m=>`${esc(m.label)} <b>${dhMetricValue(m)}</b> ${esc(m.unit)}`).join('<br>')||esc(l.note||'보고서의 관련 지역')} ${l.note&&l.impacts?.length?`<small>${esc(l.note)}</small>`:''}</td><td>${Number.isFinite(l.lat)&&Number.isFinite(l.lng)?`<button class="btn small" data-action="v2-history-location" data-location-id="${l.id}">${l.precision==='exact'?'기재 좌표':'구 대표점'}</button>`:badge('정확 좌표 미확보')}</td><td>${historicSourceLinkV2(e,l.page,l.page+'쪽')}</td></tr>`).join('')}</tbody></table></div>`;}
function mountHistoryV2(){
  const m=createMapV2('history-map-v2','archive',[4.6,114.7],9),selected=historySelectionV2(),es=historicFilteredV2(),points=[];
  if(ndmcDistricts.features?.length)L.geoJSON(ndmcDistricts,{style:f=>({color:'#407e9d',weight:1.5,fillColor:'#4f9faf',fillOpacity:.07,dashArray:'5 5'}),onEachFeature:(f,l)=>l.bindTooltip(esc(f.properties.NAME_1||f.properties.name||'구 경계 참고자료'))}).addTo(m);
  for(const e of es){for(const loc of e.locations.filter(l=>Number.isFinite(l.lat)&&Number.isFinite(l.lng))){points.push([loc.lat,loc.lng]);const active=selected?.id===e.id;L.circleMarker([loc.lat,loc.lng],{radius:active?12:7,color:active?'#fff':'#3381a5',weight:active?3:2,fillColor:active?'#e2a64e':'#4f93b5',fillOpacity:active?1:.4}).addTo(m).bindTooltip(`${esc(e.title)}<br>${esc(loc.name)} · 구 대표 위치`).on('click',()=>{state.historyEvent=e.id;state.historyLocation=loc.id;render();});}}
  m._fit=()=>{if(points.length)m.fitBounds(points,{padding:[45,50],maxZoom:10});};
  if(!state.historyMapMounted){m._fit();state.historyMapMounted=true;}
}
function handleDisasterV2(action,el){
  switch(action){
    case 'v2-disaster-history':go('disaster-history');return true;
    case 'v2-disaster-select':state.disasterIncident=el.dataset.caseId;render();return true;
    case 'v2-disaster-sop':openCaseSop(state.disasterIncident,'disaster');return true;
    case 'v2-disaster-river':state.station=0;state.riverReturn='disaster';go('river');return true;
    case 'v2-disaster-notice':activateCaseV2(state.disasterIncident);notificationModal();return true;
    case 'v2-disaster-fit':case 'v2-history-fit':maps.forEach(m=>m._fit?.());return true;
    case 'v2-history-select':state.historyEvent=el.dataset.historyId;state.historyLocation=null;render();return true;
    case 'v2-history-location':{
      const e=historySelectionV2(),l=e?.locations.find(l=>l.id===el.dataset.locationId);if(l){state.historyLocation=l.id;const m=maps[0];m?.setView([l.lat,l.lng],10);toast(l.name+' · 구 대표 위치입니다.');}return true;}
    case 'v2-history-expand':{
      const e=historySelectionV2();if(e)modal(e.title,historicDetailV2(e),button('닫기','close-modal'),true);return true;}
    case 'v2-history-download':{
      const blob=new Blob([JSON.stringify(ndmcHistory,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='NDMC_과거재난_데이터.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('출처·정밀도가 포함된 JSON을 내려받았습니다.');return true;}
  }return false;
}
function changeDisasterV2(el){
  if(el.id==='v2-history-hazard'||el.id==='v2-history-district'){
    state[el.id==='v2-history-hazard'?'historyHazard':'historyDistrict']=el.value;state.historyLocation=null;state.historyMapMounted=false;delete state.mapViews.archive;render();return true;
  }return false;
}
