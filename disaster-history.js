'use strict';
let disasterHistoryData={events:[],reports:[],eventGroups:[],locations:[],preventionPlans:[],metadata:{}};
let disasterHistorySourceData=null;
let disasterHistoryError=false;
Object.assign(state,{disasterDataView:'history',dhDistrict:'전체',dhMukim:'전체',dhType:'',dhYear:'전체',dhQuery:'',dhListMode:'events',dhEvent:null,dhReport:null,dhLocation:null,dhShowBoundaries:true,dhShowMukims:true,dhShowPoints:true});
function projectDisasterEvents(source){
 // Keep source occurrences, report foreign keys and parent actions intact.
 const data=JSON.parse(JSON.stringify(source)),reports=data.reports||[],locations=data.locations||[],groups=data.eventGroups||[];
 const events=(data.events||[]).map(event=>({...event,reportIds:reports.filter(report=>report.eventId===event.id).map(report=>report.id)}));
 const eventActions=events.reduce((count,event)=>count+(event.actions||[]).length,0);
 return {...data,events,reports,locations,eventGroups:groups,metadata:{...data.metadata,counts:{...data.metadata?.counts,events:events.length,reports:reports.length,locations:locations.length,eventActions,eventGroups:groups.length},eventProjection:{unit:'one_disaster_occurrence_per_event',events:events.length,reports:reports.length,eventActions,excludedGroups:groups.length}}};
}
async function loadDisasterHistoryData(){
 try{
  const response=await fetch('assets/disaster-history.json');if(!response.ok)throw new Error('History data unavailable');disasterHistorySourceData=await response.json();disasterHistoryData=projectDisasterEvents(disasterHistorySourceData);
  // Runtime projection shares IDs and evidence across the dashboard and common registry.
  ndmcHistory={...ndmcHistory,sources:disasterHistoryData.metadata.sources,events:[...disasterHistoryData.events,...disasterHistoryData.eventGroups,...disasterHistoryData.preventionPlans]};
  const refs=new Map();
  for(const event of ndmcHistory.events)for(const location of event.locations||[])for(const ref of location.references||[]){
   const id=candidateIdV2(ref);if(!refs.has(id))refs.set(id,{...ref,locationIds:[]});const merged=refs.get(id);if(!merged.locationIds.includes(location.id))merged.locationIds.push(location.id);
  }
  ndmcPlaceCandidates={...ndmcPlaceCandidates,candidates:[...refs.values()]};
 }catch(error){disasterHistoryError=true;console.warn('과거 재난 데이터 읽기 실패',error);}
}
function disasterViewTabs(){return `<div class="dh-view-tabs" aria-label="재난 조회 범위"><button data-action="dh-view" data-view="history" aria-pressed="${state.disasterDataView==='history'}">과거 재난 이력</button><button data-action="dh-view" data-view="active" aria-pressed="${state.disasterDataView==='active'}">운영 현황 ${badge('예시 데이터','amber')}</button></div>`;}
function dhType(e){return opsRecordTypeInfo(e,'재난').label;}
function dhInRegion(l){return (state.dhDistrict==='전체'||(state.dhDistrict==='미확인'?!l.district:l.district===state.dhDistrict))&&(state.dhMukim==='전체'||(state.dhMukim==='미확인'?!l.mukimId:l.mukimId===state.dhMukim));}
function dhLocationsInScope(){return disasterHistoryData.locations.filter(dhInRegion);}
function dhAllReports(){return [...disasterHistoryData.reports,...(typeof opsLocalReports==='function'?opsLocalReports():[])];}
function dhReportsForEvent(eventId){return dhAllReports().filter(report=>report.eventId===eventId);}
function dhEventSearchText(event){return [event.id,event.title,event.summary,event.titleOriginal].filter(Boolean).join(' ').toLowerCase();}
function dhReportSearchText(report){return [report.id,report.reportNumber,String(report.reportNumber).padStart(3,'0'),report.placeName,report.incidentType,report.damageSummary,report.outcome,report.district,report.mukimName,...(report.dispatchUnits||[])].filter(value=>value!==undefined&&value!==null).join(' ').toLowerCase();}
function dhEventsInScope(includeType=true){
 const regionFiltered=state.dhDistrict!=='전체'||state.dhMukim!=='전체',ids=new Set([...dhLocationsInScope().map(l=>l.eventId),...dhAllReports().filter(dhInRegion).map(r=>r.eventId)]),q=state.dhQuery.trim().toLowerCase();
 return disasterHistoryData.events.filter(e=>(!regionFiltered||ids.has(e.id))&&(!includeType||!state.dhType||dhType(e)===state.dhType)&&(state.dhYear==='전체'||e.dateStart.startsWith(state.dhYear))&&(!q||dhEventSearchText(e).includes(q)||(e.locations||[]).some(l=>dhInRegion(l)&&l.name.toLowerCase().includes(q))||dhReportsForEvent(e.id).some(r=>dhInRegion(r)&&dhReportSearchText(r).includes(q)))).sort((a,b)=>b.dateStart.localeCompare(a.dateStart)||a.id.localeCompare(b.id));
}
function dhFilterContext(){
 const query=state.dhQuery.trim(),filters=[
  ['행정구',state.dhDistrict==='전체'?'전체':state.dhDistrict==='미확인'?'미확인':adminDistrictLabel(state.dhDistrict),state.dhDistrict!=='전체'],
  ['무킴',state.dhMukim==='전체'?'전체':state.dhMukim==='미확인'?'미확인':adminMukimLabel(state.dhMukim),state.dhMukim!=='전체'],
  ['연도',state.dhYear==='전체'?'전체':state.dhYear+'년',state.dhYear!=='전체'],
  ['유형',state.dhType||'전체',!!state.dhType],
  ['검색',query||'없음',!!query]
 ],filtered=filters.some(([, ,active])=>active);
 return `<div class="dh-context"><div class="dh-context-heading"><strong>NDMC · CFE 재난 이력</strong><span>2017~2025년 제공 자료 · 재난 발생별 이벤트와 연결 신고</span></div><div class="dh-filter-context" aria-label="현재 이력 조회 조건"><span class="dh-filter-caption">현재 조회</span><div class="dh-filter-chips">${filters.map(([label,value,active])=>`<span class="dh-filter-chip ${active?'is-active':''}" title="${esc(label+': '+value)}"><span>${label}</span><b>${esc(value)}</b></span>`).join('')}</div>${filtered?button('전체 이력 보기','dh-clear','small ghost','reset'):''}</div></div>`;
}
function dhReportsInScope(){
 const q=state.dhQuery.trim().toLowerCase(),events=new Map(dhEventsInScope().map(event=>[event.id,event]));
 return dhAllReports().filter(r=>events.has(r.eventId)&&dhInRegion(r)&&(!q||dhEventSearchText(events.get(r.eventId)).includes(q)||dhReportSearchText(r).includes(q)));
}
function dhSelectedReport(){const event=dhSelectedEvent();return dhReportsInScope().find(report=>report.id===state.dhReport&&report.eventId===event?.id)||null;}
function dhSelectedEvent(){
 const events=dhEventsInScope();return events.find(e=>e.id===state.dhEvent)||events[0]||null;
}
function dhPeriod(e){return !e.dateEnd||e.dateStart===e.dateEnd?e.dateStart:`${e.dateStart} ~ ${e.dateEnd}`;}
function dhMetricValue(m){return (m.qualifier==='approximate'?'약 ':['more_than','greater_than'].includes(m.qualifier)?'> ':m.qualifier==='nearly'?'약 ':'')+esc(fmt(m.value));}
function dhRegionControls(){
 const years=[...new Set(disasterHistoryData.events.map(e=>e.dateStart.slice(0,4)))].sort().reverse();
 return `<details class="dh-map-overlay" ${innerWidth>760?'open':''}><summary>지역·기간·유형</summary><div class="dh-region-fields"><label>행정구<select id="dh-district">${['전체',...OPS_DISTRICTS,'미확인'].map(d=>`<option value="${esc(d)}" ${state.dhDistrict===d?'selected':''}>${esc(d==='미확인'?'구 미확인':adminDistrictLabel(d))}</option>`).join('')}</select></label><label>무킴<select id="dh-mukim"><option value="전체">전체 무킴</option>${adminMukimsForDistrict(state.dhDistrict).map(f=>`<option value="${esc(f.properties.mukim_id)}" ${state.dhMukim===f.properties.mukim_id?'selected':''}>${esc(f.properties.name_en)}</option>`).join('')}<option value="미확인" ${state.dhMukim==='미확인'?'selected':''}>무킴 미확인</option></select></label><label>발생 연도<select id="dh-year">${['전체',...years].map(y=>`<option value="${y}" ${state.dhYear===y?'selected':''}>${y==='전체'?'전체 기간':y+'년'}</option>`).join('')}</select></label><label>재난 유형<select id="dh-type">${opsTypeOptions('재난',state.dhType,{includeAll:true})}</select></label><button class="btn small" data-action="dh-clear">조회 초기화</button></div></details>`;
}
function dhOpenRegister(type=''){
 Object.assign(state,{opsDomain:'재난',opsDistrict:state.dhDistrict,opsMukim:state.dhMukim,opsType:type,opsWaterZone:'전체',opsStatus:'기존 이력',opsOrigin:'기존 이력',opsQuery:state.dhQuery,opsFrom:state.dhYear==='전체'?'':state.dhYear+'-01-01',opsTo:state.dhYear==='전체'?'':state.dhYear+'-12-31',opsView:'list'});go('events');
}
function disasterHistoryPage(){
 const events=dhEventsInScope(),selected=dhSelectedEvent(),report=dhSelectedReport(),reports=dhReportsInScope();
 state.dhListMode='events';state.dhEvent=selected?.id||null;state.dhReport=report?.id||null;
 const eventLocations=dhLocationsInScope().filter(l=>l.eventId===selected?.id),location=eventLocations.find(l=>l.id===state.dhLocation);
 const regional=dhEventsInScope(false),types=opsTypeCatalog('재난');
 const kpi=(label,value,note,action)=>`<button class="ops-kpi dh-kpi" data-action="${action||'dh-register'}"><span>${label}</span><strong>${fmt(value)}<small>건</small></strong><small>${note}</small></button>`;
 const years=[...new Set(events.map(e=>e.dateStart.slice(0,4)))].sort(),max=Math.max(1,...years.map(y=>events.filter(e=>e.dateStart.startsWith(y)).length));
 return `<div class="dh-page">${title('재난상황관제','이벤트별 신고·피해·조치를 원문 근거와 함께 조회합니다.',button('데이터 다운로드','dh-download','','download')+button('신규 이벤트 접수','new-event','primary','plus'))}${disasterViewTabs()}
 ${dhFilterContext()}
 ${disasterHistoryError?'<div class="ops-inline-note">과거 재난 데이터를 불러오지 못했습니다.</div>':''}
 <div class="ops-kpis dh-kpis">${kpi('재난 이벤트 이력',events.length,`현재 ${fmt(events.length)} / 전체 ${fmt(disasterHistoryData.events.length)}건`,'dh-events-mode')}${kpi('연결 신고',reports.length,`조회 조건에 해당하는 신고 / 전체 ${fmt(dhAllReports().length)}건`,'dh-reports-mode')}${kpi('이벤트 조치 기록',events.reduce((n,e)=>n+(e.actions||[]).length,0),'현재 조회 이벤트의 기관별 원문 조치','dh-register')}${kpi('근거 문서',new Set(events.map(e=>e.sourceId)).size,'발생·피해·조치의 출처','dh-evidence-current')}</div>
 <div class="dh-grid"><aside class="dh-events">${opsSection('이벤트 이력 '+events.length+'건',`<label class="dh-search"><input type="search" id="dh-query" aria-label="과거 이벤트 검색" value="${esc(state.dhQuery)}" placeholder="지역·이벤트·신고번호·출동대 검색"></label><div class="dh-event-list">${events.map(event=>dhEventCard(event,selected)).join('')||'<div class="ops-empty">선택 조건의 이벤트가 없습니다.</div>'}</div><div class="dh-list-note">재난 발생 1건을 이벤트 1건으로 관리하며, 각 신고는 해당 이벤트에 연결됩니다.</div>`,button('이벤트 목록','dh-register','small ghost'))}</aside>
 <div class="dh-gis">${opsSection('선택 이벤트 지역',`<div class="dh-map-stage"><div id="disaster-history-map"></div>${dhRegionControls()}</div><div class="dh-map-legend"><span>GIS 참조 위치·경계는 실제 피해 위치·범위와 다름</span><span>Windy: 현재·예보 기상</span></div><div class="dh-selection"><div><small>${report?'연결 신고 '+esc(report.reportNumber??'추가')+' · '+esc(opsDate(report.reportedAt))+' BNT':'발생·기록 기간 '+esc(selected?dhPeriod(selected):'—')}</small><strong>${esc(report?.placeName||location?.name||selected?.title||'선택 기록 없음')}</strong><span>${report?((report.references||[]).length?'GIS 참조 위치 연결 · 실제 발생시각 미확인':'좌표 미확보 · 실제 발생시각 미확인'):selected?.dateBasis||''}</span></div><div class="dh-selection-actions">${report?opsButton('신고 상세','dh-report-open',report.id,'','primary small')+button('이벤트 전체 위치','dh-clear-report','small ghost'):selected?opsButton('이벤트 상세','ops-open',selected.id,'','primary small')+(dhReportsForEvent(selected.id).length?opsButton('연결 신고 '+dhReportsForEvent(selected.id).length+'건','dh-event-reports',selected.id,'','small ghost'):''):''}</div></div>`,button('전체 범위','dh-fit','small ghost','expand'))}</div>
 <aside class="dh-summary">${opsSection('유형별 이벤트',`<div class="ops-hazard-grid">${types.map(t=>{const count=regional.filter(e=>dhType(e)===t.label).length;return `<button class="ops-hazard-cell ${count?'has-events':'is-empty'} ${state.dhType===t.label?'selected':''}" aria-pressed="${state.dhType===t.label}" data-action="dh-type-select" data-type="${esc(t.label)}"><i style="--hazard-color:${t.color}"></i><span>${esc(t.label)}</span><b>${count}<small>건</small></b></button>`;}).join('')}</div>`,badge('이벤트 기준','teal'))}
 ${opsSection(report?'신고 처리 기록':location?'선택 지역 피해':'선택 이벤트 피해',report?dhReportSummary(report):dhImpactSummary(selected,location),selected?badge(selected.sourceId==='CFE-2022'?'CFE':'NDMC'):'')}
 ${opsSection('연도별 이벤트',`<div class="dh-year-chart">${years.map(year=>{const n=events.filter(e=>e.dateStart.startsWith(year)).length;return `<button data-action="dh-year-select" data-year="${year}" aria-label="${year}년 ${n}건"><b>${n}</b><i style="height:${Math.max(3,45*n/max)}px"></i><span>${year.slice(2)}</span></button>`;}).join('')||'<div class="ops-empty">해당 기록 없음</div>'}</div><div class="dh-links">${selected?opsButton('대응·처리 '+selected.actions.length+'건','ops-open-task',selected.id)+opsButton('원문 보기','dh-evidence',selected.id):''}</div><a class="dh-plan-link" href="/plans">예방계획 ${disasterHistoryData.preventionPlans.length}건 ${icon('chevron')}</a>`)}
 </aside></div></div>`;
}
function dhEventCard(e,selected){const reports=dhReportsForEvent(e.id),matched=dhReportsInScope().filter(report=>report.eventId===e.id).length;return `<button class="dh-event ${e.id===selected?.id?'selected':''}" data-action="dh-select-event" data-id="${esc(e.id)}"><span class="between">${badge(dhType(e),'teal')}<small>${esc(e.dateStart)}</small></span><strong>${esc(e.title)}</strong><span>${esc(e.districts.map(adminDistrictLabel).join(' · ')||'구 미확인')}</span><small>${e.occurrenceOrdinal?'같은 장소의 '+e.occurrenceOrdinal+'차 발생 · ':''}${e.sourceId==='CFE-2022'?'CFE 2022':'NDMC'} · 연결 신고 ${reports.length===matched?reports.length:matched+' / '+reports.length}건 · 조치 ${(e.actions||[]).length}건${disasterPhotosFor(e).length?' · 사진 '+disasterPhotosFor(e).length+'장':''}</small></button>`;}
function dhReportCard(r,selected){return `<button class="dh-event ${r.id===selected?.id?'selected':''}" data-action="dh-select-report" data-id="${esc(r.id)}"><span class="between">${badge('신고 '+String(r.reportNumber).padStart(3,'0'),'amber')}<small>${esc(r.reportedAt.slice(11,16))} BNT</small></span><strong>${esc(r.incidentType)} · ${esc(r.placeName)}</strong><span>${esc(adminDistrictLabel(r.district))} · ${r.outcomeCode==='no_trace_found'?'현장 흔적 미발견':'처리시각 기록'}</span><small>GIS 참조 ${r.references.length?'연결':'미확보'} · 원문 ${r.sourcePage}쪽</small></button>`;}
function dhReportTime(value){return value?String(value).slice(11,16)||'미확인':'미확인';}
function dhReportSummary(r){return `<div class="dh-impacts dh-report-facts"><div><span>신고 시각</span><strong>${esc(dhReportTime(r.reportedAt))}</strong></div><div><span>신고 처리 완료</span><strong>${esc(dhReportTime(r.completedAt))}</strong></div><div><span>출동대</span><b>${esc((r.dispatchUnits||[]).join(' · ')||'미기재')}</b></div><p>${esc((r.outcomeCode==='no_trace_found'?r.outcome:r.damageSummary)||'피해·영향 미기재')} · 브루나이 시간</p></div>`;}
function dhImpactSummary(event,location){
 if(!event)return '<div class="ops-empty">선택한 발생 이력 없음</div>';
 const metrics=location?(location.impacts||[]):event.metrics||[];
 return `<div class="dh-impacts">${metrics.slice(0,3).map(m=>`<div><span>${esc(m.label)}</span><strong>${dhMetricValue(m)}<small>${esc(m.unit)}</small></strong></div>`).join('')||`<p>${esc(location?.note||event.summary)}</p>`}<p>${location?'선택 지역에 기재된 내용':event.dateBasis||'해당 발생 기록의 원문 집계'}${metrics.length>3?' · 나머지 지표는 상세에서 확인':''}</p></div>`;
}
function dhReportFacts(r){return `<div class="dh-report-detail"><div class="inline">${badge(r.incidentType,'amber')}${badge(r.outcomeCode==='no_trace_found'?'현장 흔적 미발견':'처리시각 기록')}</div><h3>${esc(r.placeName)}</h3><dl class="ops-facts"><div><dt>신고 시각</dt><dd>${esc(opsDate(r.reportedAt))} BNT</dd></div><div><dt>원문 처리 완료</dt><dd>${esc(opsDate(r.completedAt))} BNT</dd></div><div><dt>행정구 / 무킴</dt><dd>${esc(adminDistrictLabel(r.district))} / ${esc(r.mukimName||'미확인')}</dd></div><div><dt>출동대</dt><dd>${esc(r.dispatchUnits.join(' · '))}</dd></div></dl><h4>피해·영향</h4><p>${esc(r.damageSummary)}</p><h4>조치·확인 결과</h4><p>${esc(r.outcome)}</p><p class="ops-muted">${esc(r.completionEvidence)}</p><h4>위치 근거</h4><p>${esc(r.matchingNote||'GIS 참조 위치 미확보. 원문 지명을 보존했습니다.')}</p>${r.notes.length?'<h4>확인 사항</h4>'+r.notes.map(n=>`<p>${esc(typeof n==='string'?n:n.text||JSON.stringify(n))}</p>`).join(''):''}<div class="dh-report-source">${historicSourceLinkV2(r,r.sourcePage,'원문 '+r.sourcePage+'쪽 · 신고번호 '+r.sourceRow)}</div><p class="ops-muted">문서 집계시각 ${esc(opsDate(r.sourceReportedAt))} BNT · 각 행의 시각을 별도로 보존합니다.</p></div>`;}
function dhReportDetail(id){if(dhAllReports().some(report=>report.id===id))opsOpenReport(id);}
function dhReportLocation(report){return disasterHistoryData.locations.find(location=>location.id===report.locationId&&location.eventId===report.eventId)||null;}
function dhReportTable(eventId,{scoped=false}={}){
 const all=dhReportsForEvent(eventId),rows=scoped?dhReportsInScope().filter(report=>report.eventId===eventId):all;
 const event=disasterHistoryData.events.find(record=>record.id===eventId),count=rows.length===all.length?rows.length:rows.length+' / '+all.length;
 const row=report=>{
  const latest=typeof opsReportUpdates==='function'?opsReportUpdates(report.id).at(-1):null;
  const status=typeof opsReportStatus==='function'?opsReportStatus(report):report.completedAt?'처리 완료':'처리 확인 필요';
  const team=latest?.team||(report.dispatchUnits||[]).join(' · ')||'미기재',at=latest?.at||report.completedAt;
  return `<tr class="${report.id===state.dhReport?'is-selected':''}"><td><strong>${esc(report.reportNumber??'추가')} · ${esc(report.incidentType||'신고')}</strong><small>${esc(report.id)}</small></td><td>${esc(report.placeName||'지역 미기재')}<small>${esc(adminDistrictLabel(report.district||'미확인'))} · ${esc(report.mukimName||'무킴 미확인')}</small></td><td>${esc(opsDate(report.reportedAt))}<small>최근 처리 ${esc(opsDate(at))} · BNT</small></td><td>${esc(team)}</td><td>${badge(status,status==='처리 완료'?'teal':'amber')}<small>${latest?'추가 처리 기록':report.outcomeCode==='no_trace_found'?'현장 흔적 미발견':report.sourceId?'원문 처리 기록':'등록 신고'}</small></td><td><div class="dh-report-row-actions">${opsButton('신고 상세','dh-report-open',report.id)}${dhReportLocation(report)?opsButton('지도','dh-select-report',report.id):''}</div></td></tr>`;
 };
 return opsSection('연결 신고 '+count+'건',`<div class="dh-report-parent">${esc(event?.title||eventId)}<span>이 이벤트에 접수된 신고별 피해·출동·처리 기록</span></div><div class="ops-table-wrap dh-report-table"><table class="ops-table"><thead><tr><th>신고번호 / 유형</th><th>지역</th><th>신고 / 최근 처리</th><th>담당·출동대</th><th>처리 상태</th><th>조회</th></tr></thead><tbody>${rows.map(row).join('')||'<tr><td colspan="6">조회 조건에 해당하는 연결 신고가 없습니다.</td></tr>'}</tbody></table></div>`,badge('이벤트 하위 신고','teal'));
}
function mountDisasterHistory(){
 const event=dhSelectedEvent(),report=dhSelectedReport(),locations=dhLocationsInScope().filter(l=>l.eventId===event?.id);
 mountDisasterHistoryMap({event,locations,showBoundaries:state.dhShowBoundaries,showMukims:state.dhShowMukims,showPoints:state.dhShowPoints,selectedDistrict:state.dhDistrict,selectedMukim:state.dhMukim,selectedLocationId:report?.locationId||state.dhLocation,onSelectLocation:id=>{state.dhLocation=id;const l=disasterHistoryData.locations.find(l=>l.id===id);state.dhEvent=l?.eventId||event?.id||null;state.dhReport=l?.reportId||null;render();},onSelectDistrict:d=>{state.dhDistrict=d;state.dhMukim='전체';state.dhLocation=null;state.dhReport=null;render();},onSelectMukim:id=>{state.dhMukim=id;state.dhDistrict=adminMukimById(id)?.properties.district_id||state.dhDistrict;state.dhLocation=null;state.dhReport=null;render();}});
 const overlay=document.querySelector('.dh-map-overlay');if(overlay){L.DomEvent.disableClickPropagation(overlay);L.DomEvent.disableScrollPropagation(overlay);}
}
function dhExportPayload(){
 const events=dhEventsInScope(),ids=new Set(events.map(event=>event.id)),reports=dhReportsInScope(),locations=dhLocationsInScope().filter(location=>ids.has(location.eventId));
 return {metadata:disasterHistoryData.metadata,export:{at:new Date().toISOString(),filters:{district:state.dhDistrict,mukim:state.dhMukim,type:state.dhType,year:state.dhYear,query:state.dhQuery},counts:{events:events.length,reports:reports.length,eventActions:events.reduce((count,event)=>count+(event.actions||[]).length,0),locations:locations.length},note:'재난 발생을 이벤트로 집계하며 reports와 locations의 eventId는 해당 부모 이벤트를 가리킵니다. 연결 신고와 이벤트 조치는 별도로 집계합니다.'},events,reports,locations,eventGroups:disasterHistoryData.eventGroups};
}
function handleDisasterHistory(action,el){
 if(!action.startsWith('dh-'))return false;
 switch(action){
  case 'dh-view':state.disasterDataView=el.dataset.view==='active'?'active':'history';render();break;
  case 'dh-events-mode':state.dhListMode='events';state.dhLocation=null;state.dhReport=null;render();break;
  case 'dh-reports-mode':{const reports=dhReportsInScope(),eventId=reports.find(report=>report.eventId===dhSelectedEvent()?.id)?.eventId||reports[0]?.eventId;if(eventId)opsOpen(eventId,'reports');else toast('조회 조건에 해당하는 연결 신고가 없습니다.');break;}
  case 'dh-event-reports':opsOpen(el.dataset.id,'reports');break;
  case 'dh-select-event':state.dhEvent=el.dataset.id;state.dhReport=null;state.dhLocation=null;render();break;
  case 'dh-select-report':{const report=dhAllReports().find(row=>row.id===el.dataset.id);if(!report)break;if(!dhReportLocation(report)){toast('연결된 GIS 위치가 없습니다.');break;}Object.assign(state,{disasterDataView:'history',dhEvent:report.eventId,dhReport:report.id,dhLocation:report.locationId||null,dhDistrict:'전체',dhMukim:'전체',dhType:'',dhYear:'전체',dhQuery:''});if(state.route==='disaster')render();else go('disaster');break;}
  case 'dh-clear-report':state.dhReport=null;state.dhLocation=null;render();break;
  case 'dh-report-open':dhReportDetail(el.dataset.id);break;
  case 'dh-type-select':state.dhType=state.dhType===el.dataset.type?'':el.dataset.type;state.dhListMode='events';state.dhLocation=null;state.dhReport=null;render();break;
  case 'dh-year-select':state.dhYear=state.dhYear===el.dataset.year?'전체':el.dataset.year;state.dhLocation=null;state.dhReport=null;render();break;
  case 'dh-register':dhOpenRegister(state.dhType);break;
  case 'dh-evidence':opsOpen(el.dataset.id,'evidence');break;
  case 'dh-evidence-current':if(dhSelectedEvent())opsOpen(dhSelectedEvent().id,'evidence');break;
  case 'dh-clear':Object.assign(state,{dhDistrict:'전체',dhMukim:'전체',dhType:'',dhYear:'전체',dhQuery:'',dhLocation:null,dhReport:null});render();break;
  case 'dh-fit':maps.find(m=>m.getContainer().id==='disaster-history-map')?._fit?.();break;
  case 'dh-download':{
   const payload=dhExportPayload();
   const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='브루나이_재난_발생_신고_이력.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;
  }
 }
 return true;
}
function changeDisasterHistory(el){
 const fields={'dh-district':'dhDistrict','dh-mukim':'dhMukim','dh-type':'dhType','dh-year':'dhYear','dh-query':'dhQuery'};if(!fields[el.id])return false;
 state[fields[el.id]]=el.value;state.dhLocation=null;state.dhReport=null;
 if(el.id==='dh-district')state.dhMukim='전체';
 if(el.id==='dh-mukim'&&adminMukimById(el.value))state.dhDistrict=adminMukimById(el.value).properties.district_id;
 render();return true;
}
