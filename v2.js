'use strict';

const baseWaterV2=water,baseSopV2=sop,baseDataPageV2=dataPage,baseEventsV2=events,baseRiverV2=river;
routes.splice(0,routes.length,
  ['overview','통합상황관제','grid','관제 개요'],
  ['water','수도관제','water','수도 관리'],
  ['water-analysis','구역 분석','chart','수도 관리'],
  ['water-assets','자산·누수 이력','layers','수도 관리'],
  ['disaster','재난상황관제','alert','재난 관리'],
  ['disaster-history','과거 재난자료','file','재난 관리'],
  ['river','수위','river','재난 관리'],
  ['history','관측 이력','chart','재난 관리'],
  ['weather','기상 정보','cloud','재난 관리'],
  ['events','상황 접수','list','공통 업무'],
  ['sop','이벤트 대응·SOP','shield','공통 업무'],
  ['data','자료·상황보고','database','공통 업무']
);

appShell=function(){
  const navItem=(route,sub=false)=>{const r=routes.find(x=>x[0]===route);return `<a href="/${route}" class="nav-link ${sub?'v2-nav-sub':''} ${state.route===route?'active':''}" ${state.route===route?'aria-current="page"':''} title="${r[1]}">${icon(r[2])}<span>${r[1]}</span></a>`;};
  $('#sidebar').innerHTML=`<a class="brand" href="/disaster" aria-label="재난상황관제"><div class="brand-mark"><i></i><i></i><i></i></div><div><strong>통합 관제</strong><small>BRUNEI SMART CITY</small></div></a><nav aria-label="주요 메뉴"><div class="nav-group"><div class="nav-label">수도 관리</div>${navItem('water')}${navItem('water-analysis',true)}${navItem('water-assets',true)}</div><div class="nav-group"><div class="nav-label">재난 관리</div>${navItem('disaster')}${navItem('disaster-history',true)}${navItem('river',true)}${navItem('weather',true)}</div><div class="nav-group"><div class="nav-label">공통 업무</div>${navItem('events')}${navItem('sop')}${navItem('data')}</div></nav><div class="nav-bottom"><b>브루나이 · 수도 · 재난</b><br>한글 종합 시안<br><span>설계 검토본 · 2026.10</span></div>`;
  $('#topbar').innerHTML=`<div class="top-left"><button class="icon-button menu-toggle" data-action="menu" aria-label="메뉴 열기">${icon('menu')}</button><span class="topbar-title">브루나이 통합 관제 플랫폼</span><i class="divider"></i><span class="preview-badge">종합 화면 시안</span></div><div class="top-right"><span class="v2-top-status"><i></i>로컬 검토 모드</span><form class="global-search" id="global-search">${icon('search')}<input name="q" aria-label="구역 시설 검색" placeholder="구역·시설 검색"><kbd>↵</kbd></form><button class="icon-button" data-action="help" aria-label="시안 안내">${icon('help')}</button><button class="icon-button" data-action="notifications" aria-label="업무 알림">${icon('bell')}</button><i class="divider"></i><span class="avatar">관제</span><span class="user-name">관제자<br><small>통합 관제센터</small></span></div>`;
};

function waterTabsV2(active){return `<div class="tab-bar v2-domain-tabs">${[['water','command','수도관제','grid'],['water-analysis','analysis','구역 분석','chart'],['water-assets','assets','자산·누수 이력','layers']].map(([r,k,l,i])=>`<a class="tab ${active===k?'active':''}" href="/${r}">${icon(i)}${l}</a>`).join('')}<span class="v2-tab-context">수도 관리 · 관측과 대응</span></div>`;}
function waterPageV2(){
  state.waterTab=state.route==='water-analysis'?'analysis':state.route==='water-assets'?'assets':'command';
  if(state.waterTab==='assets'){
    const html=baseWaterV2();const start=html.indexOf('<div class="tab-bar">'),end=html.indexOf('<div class="filter-bar">');
    return html.slice(0,start)+waterTabsV2('assets')+html.slice(end);
  }
  return title(state.waterTab==='command'?'수도관제':'구역별 누수 분석',state.waterTab==='command'?'활성 수도 이벤트와 시설 분포, 처리 통계와 압력 추이를 확인합니다.':'구역 요약과 공간 분포, 추이를 함께 비교합니다.',button('신규 이벤트 접수','new-event','primary','plus'))+waterTabsV2(state.waterTab)+(state.waterTab==='analysis'?waterAnalysisV2():waterCommandV2());
}
function overviewV2(){
  const history=ndmcHistory.events.filter(e=>e.recordKind==='historical_event');
  return title('통합상황관제','수도·재난 관제와 확보 자료를 연결해 확인합니다.',button('자료 현황','go-data','','database')+button('신규 이벤트 접수','new-event','primary','plus'))+
  `<div class="v2-domain-entry-grid"><a class="v2-domain-entry water" href="/water"><div class="v2-domain-icon">${icon('water')}</div><div><span class="v2-overline">수도 관리</span><h2>수도관제</h2><p>시설·누수 · 구역 분석 · 복구 업무</p></div><div class="v2-entry-stats"><strong>4,626<small>시설</small></strong><span>원천 누수 이력 11건</span></div><span class="v2-entry-arrow">${icon('chevron')}</span></a><a class="v2-domain-entry disaster" href="/disaster"><div class="v2-domain-icon">${icon('alert')}</div><div><span class="v2-overline">재난 관리</span><h2>재난상황관제</h2><p>이벤트·대응 · 하천 관측 · 과거 재난자료</p></div><div class="v2-entry-stats"><strong>${history.length}<small>과거 기록</small></strong><span>예방계획 ${ndmcHistory.events.filter(e=>e.recordKind==='mitigation_plan').length}건 별도</span></div><span class="v2-entry-arrow">${icon('chevron')}</span></a></div>
  <div class="v2-overview-grid"><div>${mapPanel('overview-map',{title:'수도시설 공간 현황',size:'large'})}<div class="v2-overview-strip"><span>${icon('layers')}실제 제공 GIS <b>4,640개</b></span><span>급수구역 도형 <b>3개</b></span><span>GEOP 건물 <b>1,176개</b> · 별도 자료</span>${button('자산·이력 보기','v2-open-assets','small ghost','chevron')}</div></div>
  <div class="v2-command-column">${v2Panel('과거 재난자료',`<div class="v2-overview-records">${history.map(e=>`<button data-action="v2-overview-history" data-history-id="${e.id}"><span>${badge(e.type,historicTypeColorV2(e.type))}<small>${esc(e.dateStart||'')}</small></span><strong>${esc(e.title)}</strong><small>${esc(e.districts.join(' · '))}</small>${icon('chevron')}</button>`).join('')}</div><div class="v2-panel-actions">${button('지도·상세 보기','v2-disaster-history','small','pin')}</div>`,badge('실제 보고서','teal'))}
  ${v2Panel('진행 업무',`<div class="v2-case-list">${casesEventsV2().slice(0,2).map(c=>`<button class="v2-overview-task" data-action="v2-open-case" data-case-id="${c.id}"><span class="between">${badge(c.status,c.color)}<small>${c.progress}/5 완료</small></span><strong>${esc(c.title)}</strong><span>${esc(c.team)}</span></button>`).join('')}</div>`,badge('예시 데이터','amber'))}</div></div>
  <div class="v2-connection-strip"><strong>${icon('link')}자료 연결 현황</strong><span>수도 GIS ${badge('확보','teal')}</span><span>과거 재난자료 ${badge('문서 전사','teal')}</span><span>기상 API ${badge('미연동')}</span><span>수위·CCTV ${badge('미연동')}</span>${button('전체 보기','go-data','small ghost','chevron')}</div>`;
}
function dataPageV2(){
  const n=ndmcHistory.events.filter(e=>e.recordKind==='historical_event').length;
  return baseDataPageV2().replace('<div class="tab-bar">',`<div class="v2-history-data-banner"><span>${icon('file')}<strong>과거 재난자료 ${n}건과 예방계획 1건 데이터화</strong><small>지역·피해·조치·원문 쪽수 연결</small></span>${button('지도와 상세 보기','v2-disaster-history','small primary','pin')}</div><div class="tab-bar">`);
}
function eventPageV2(){
  const html=baseEventsV2(),es=allEvents(),counts=[['접수·확인',es.filter(e=>['신규 접수','접수 확인'].includes(e.status)).length],['대응 중',es.filter(e=>e.status==='대응 중').length],['검토 대기',es.filter(e=>e.status==='검토 대기').length],['종결',es.filter(e=>e.status==='종결').length]];
  const a=html.indexOf('<div class="event-summary">'),b=html.indexOf('<div class="filter-bar">');
  return html.slice(0,a)+`<div class="event-summary">${counts.map(([l,n])=>`<div class="summary-item"><strong>${n}</strong><span>${l}</span></div>`).join('')}</div>`+html.slice(b);
}
function riverPageV2(){
  return baseRiverV2().replace('<div class="page-actions">',`<div class="page-actions">${button('재난 관제로','go-disaster','','chevron')}`);
}
render=function(){
  cancelAnimationFrame(mapFrame);maps.forEach(m=>{m.stop();m.eachLayer(layer=>{if(layer._redrawRequest){L.Util.cancelAnimFrame(layer._redrawRequest);layer._redrawRequest=null;}});m.remove();});maps=[];
  appShell();document.body.dataset.route=state.route;
  const pages={overview:operationsOverview,water:waterPageV2,'water-analysis':waterPageV2,'water-assets':waterPageV2,disaster:()=>operationsOverview('재난'),'disaster-history':()=>operationsRegister('재난'),river:()=>opsWithTabs(baseRiverV2(),'observations'),history:()=>opsWithTabs(history(),'observations'),weather:()=>opsWithTabs(weather(),'observations'),events:operationsRegister,incident:operationsIncident,tasks:operationsTasks,insights:operationsInsights,plans:operationsPlans,sop:baseSopV2,data:dataMonitoringPage};
  $('#content').innerHTML=(pages[state.route]||overviewV2)();
  document.title=`${routes.find(r=>r[0]===state.route)?.[1]||'통합상황관제'} · 브루나이 한글 종합 시안`;
  mapFrame=requestAnimationFrame(()=>{
    mountOperations();
    if($('#overview-map'))initMap('overview-map');
    if($('#water-map'))initMap('water-map',{water:true});
    if($('#river-map'))initMap('river-map',{river:true});
    if(state.route==='water')mountWaterV2();
    if(state.route==='water-analysis')mountAnalysisV2();
    if($('#disaster-map-v2'))mountDisasterV2();
    if($('#history-map-v2'))mountHistoryV2();
  });
};

function showCaseV2(id){
  const c=caseById(id),run=caseRun(id);state.modalCaseId=id;
  modal('상황 확인',`<div class="modal-meta">${esc(c.id)} · 이벤트</div><h3 style="margin-bottom:14px">${esc(c.title)}</h3><dl class="definition-list"><dt>상황 유형</dt><dd>${esc(c.type)}</dd><dt>지역</dt><dd>${esc(c.area)}</dd><dt>담당</dt><dd>${esc(c.team||'담당 미배정')}</dd><dt>현재 상태</dt><dd>${badge(run.closed?'종결':'대응 중',run.closed?'gray':'blue')}</dd><dt>근거</dt><dd>${esc(c.description||c.note||'예시 데이터')}</dd></dl><div style="margin-top:20px">${caseProgressV2(id)}</div>`,button('닫기','close-modal')+`<button class="btn primary" data-action="v2-open-modal-case" data-case-id="${esc(id)}">이 이벤트의 SOP 열기</button>`);
}
function handleRootV2(action,el){
  if(action.startsWith('event:')){showCaseV2(action.slice(6));return true;}
  if(action.startsWith('search-asset:')){state.asset=action.slice(13);state.zone='전체';state.kind='all';state.waterTab='assets';$('#dialog').close();go('water-assets');return true;}
  switch(action){
    case 'go-water-leaks':state.kind='leak';go('water-assets');return true;
    case 'water-assets':case 'v2-open-assets':go('water-assets');return true;
    case 'water-analysis':go('water-analysis');return true;
    case 'go-sop':openCaseSop(state.eventId||state.waterIncident,state.route);return true;
    case 'v2-open-case':case 'v2-open-modal-case':openCaseSop(el.dataset.caseId,state.route);return true;
    case 'v2-back-context':go(state.returnRoute||(['하천','재난'].includes(caseById(state.eventId).type)?'disaster':'water'));return true;
    case 'v2-overview-history':state.historyEvent=el.dataset.historyId;state.historyHazard='전체';state.historyDistrict='전체';state.historyQuery='';go('disaster-history');return true;
    case 'reset':saved=initialSaved();state.eventId=null;activateCaseV2('EVT-2026-014');$('#dialog').close();render();toast('시안의 이벤트별 진행 상태를 초기화했습니다.');return true;
    case 'help':modal('한글 종합 시안 안내',`<div class="modal-meta">수도·재난 관제와 구역 분석을 연결한 로컬 화면 시안입니다.</div><div class="dataset-card"><strong>관제 화면의 흐름</strong><p>이벤트 선택 → 관련 지도·분석·SOP 요약 → SOP 확대 → 결과 제출·검토 → 관제 복귀</p></div><div class="dataset-card"><strong>실제 자료</strong><p>제공 수도 GIS와 NDMC 과거 재난 보고서의 전사 자료입니다. 과거 기록은 구 대표점과 GIS 지명 참조점으로 표시하며, 참조점마다 근거와 검토 상태를 제공합니다. 실제 피해 좌표는 미확인 상태입니다.</p></div><div class="dataset-card"><strong>예시 데이터와 미연동 항목</strong><p>기본 등록된 관제 이벤트·수위·구역 분석 점수·SOP 조치는 예시 데이터입니다. 실제 관측·CCTV·메시지 발송은 연결 전입니다.</p></div>`,button('진행 상태 초기화','reset','','reset')+button('닫기','close-modal'));return true;
  }return false;
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]');if(!el||el.disabled)return;
  const action=el.dataset.action;
  if(handleOperations(action,el)||handleHistoryGisV2(action,el)||handleRootV2(action,el)||handleDisasterV2(action,el)||handleWaterV2(action,el)||handleAnalysisV2(action,el)){e.preventDefault();e.stopImmediatePropagation();}
},true);
document.addEventListener('change',e=>{
  if(changeOperations(e.target)||changeHistoryGisV2(e.target)||changeDisasterV2(e.target)||changeWaterV2(e.target)||changeAnalysisV2(e.target)){e.stopImmediatePropagation();}
},true);
document.addEventListener('input',e=>{
  if(e.target.id==='v2-history-search'){
    const position=e.target.selectionStart;state.historyQuery=e.target.value;render();const field=$('#v2-history-search');field.focus();field.setSelectionRange(position,position);e.stopImmediatePropagation();
  }
},true);
document.addEventListener('submit',e=>{
  if(e.target.id!=='event-form')return;e.preventDefault();e.stopImmediatePropagation();
  const f=new FormData(e.target),name=String(f.get('title')).trim(),desc=String(f.get('note')).trim();
  if(!name||!desc){toast('제목과 확인 내용을 입력하세요.');return;}
  const id='EVT-NEW-'+String(saved.events.length+1).padStart(3,'0');
  saved.events.unshift({id,title:name,type:f.get('type'),area:f.get('area'),note:desc,description:desc,time:'14:20',status:'신규 접수',color:'amber',team:'담당 미배정',progress:0,total:5,runbookTitle:'상황 대응 초안 v0.1'});
  save();$('#dialog').close();go('events');toast('이벤트를 저장했습니다.');
},true);
