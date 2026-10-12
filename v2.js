'use strict';

const baseWaterV2=water,baseSopV2=sop,baseRiverV2=river;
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

function waterTabsV2(active){return `<div class="tab-bar v2-domain-tabs">${[['water','command','수도관제','grid'],['water-analysis','analysis','구역 분석','chart'],['water-assets','assets','자산·누수 이력','layers']].map(([r,k,l,i])=>`<a class="tab ${active===k?'active':''}" href="/${r}">${icon(i)}${l}</a>`).join('')}<span class="v2-tab-context">수도 관리 · 관측과 대응</span></div>`;}
function waterPageV2(){
  state.waterTab=state.route==='water-analysis'?'analysis':state.route==='water-assets'?'assets':'command';
  if(state.waterTab==='assets'){
    const html=baseWaterV2();const start=html.indexOf('<div class="tab-bar">'),end=html.indexOf('<div class="filter-bar">');
    return html.slice(0,start)+waterTabsV2('assets')+html.slice(end);
  }
  return title(state.waterTab==='command'?'수도관제':'구역별 누수 분석',state.waterTab==='command'?'활성 수도 이벤트와 시설 분포, 처리 통계와 압력 추이를 확인합니다.':'구역 요약과 공간 분포, 추이를 함께 비교합니다.',button('신규 이벤트 접수','new-event','primary','plus'))+waterTabsV2(state.waterTab)+(state.waterTab==='analysis'?waterAnalysisV2():waterCommandV2());
}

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
