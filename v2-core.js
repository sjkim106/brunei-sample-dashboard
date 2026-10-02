'use strict';

// Shared review scenarios. These are separate from the original GIS and NDMC history.
const v2Cases = [
  {id:'EVT-2026-014',title:'Gadong 누수 신고',type:'수도',area:'Gadong',team:'수도 담당팀',time:'14:08',coords:[4.918,114.939],assetId:'wPressurePipe/DMA Gadong/wPressurePipe:646',pipeLinkBasis:'예시 관로 연결 · 현장 확인 전',description:'도로변 누수 신고를 확인하는 예시 이벤트입니다. 제공된 과거 누수 기록과 별도입니다.',runbookTitle:'누수 대응 초안 v0.1'},
  {id:'EVT-2026-015',title:'Lambak A 압력 변동 확인',type:'수도',area:'Lambak A',team:'수도 점검팀',time:'13:55',coords:[4.977,114.981],assetId:'wPressurePipe/DMA Lambak A & B/wPressurePipe/wPressurePipe_LambakA:723',pipeLinkBasis:'예시 관로 연결 · 현장 확인 전',description:'압력 변동을 점검하는 예시 이벤트입니다. 실제 센서와 판정 모델은 미연동입니다.',runbookTitle:'수도 이상 확인 초안 v0.1'},
  {id:'EVT-2026-012',title:'Lambak A 소화전 점검',type:'시설',area:'Lambak A',team:'시설 담당팀',time:'11:25',coords:[4.984,114.981],description:'시설 점검과 결과 검토를 확인하기 위한 예시 업무입니다.',runbookTitle:'시설 점검 초안 v0.1'},
  {id:'EVT-2026-013',title:'투통 관측지점 수위 확인',type:'하천',area:'Tutong',team:'재난 담당팀',time:'13:42',coords:[4.8195,114.658],description:'관측지점의 수위와 현장 상황을 확인하는 예시입니다. 실제 위험 경보는 아닙니다.',runbookTitle:'하천 상황 확인 초안 v0.1'},
  {id:'EVT-2026-016',title:'Brunei-Muara 침수 제보 확인',type:'재난',area:'Brunei-Muara',team:'현장 확인팀',time:'13:16',coords:[4.906,114.961],description:'침수 제보 접수와 현장 확인 절차를 검토하는 예시입니다. 피해·통제는 확정되지 않았습니다.',runbookTitle:'재난 제보 확인 초안 v0.1'},
];

Object.assign(state, {
  waterTab:'command', waterIncident:'EVT-2026-014', disasterIncident:'EVT-2026-013',
  disasterTab:'command', returnRoute:null, mapViews:{}, historyEvent:null,
  historyHazard:'전체', historyDistrict:'전체', historyQuery:'', historyLocation:null,
});
let ndmcHistory={sources:[],events:[],coverage:{}}, ndmcDistricts={type:'FeatureCollection',features:[]};
const runFieldsV2=['stepStates','results','checks','evidence','noticeStatus','noticeReceipt','noticeResolved','closed','audit'];

function caseById(id){
  const c=v2Cases.find(c=>c.id===id)||saved.events.find(c=>c.id===id);
  if(!c)return null;
  const team=saved.operations?.records?.[id]?.team;
  return team?{...c,team}:c;
}
function caseStepsV2(c){
  if(c.type==='하천'||c.type==='재난')return [
    ['상황 접수 확인','제보 내용과 관측·현장 확인의 출처를 확인합니다.','접수 담당자'],
    ['현장 상황 확인','위치·시각·현장 사진·관측 등 확보한 근거를 확인합니다.',c.team||'재난 담당팀'],
    ['대응 업무 배정','확인된 상황을 바탕으로 필요한 담당 업무를 배정합니다.','업무 조정자'],
    ['조치 결과 검토','조치 내용과 증빙, 미확인 사항을 검토합니다.','검토 담당자'],
    ['종결 검토','필수 조치와 후속 확인 항목을 검토합니다.','종결 검토자'],
  ];
  return [
    ['신고 접수 확인','신고 내용과 발생 위치를 확인합니다.','접수 담당자'],
    ['현장 확인','현장 상황과 관련 자산을 확인하고 근거를 남깁니다.',c.team||'담당팀'],
    ['복구 업무 배정','확인 결과를 바탕으로 담당팀과 작업 범위를 정합니다.','업무 조정자'],
    ['복구 결과 검토','복구 결과와 증빙을 검토합니다.','검토 담당자'],
    ['종결 검토','필수 조치와 남은 후속 업무를 확인합니다.','종결 검토자'],
  ];
}
function newCaseRunV2(c){
  return {stepStates:['completed','ready','blocked','blocked','blocked'],results:{0:'접수 내용과 지역을 확인했습니다. 예시 이벤트입니다.'},checks:{},evidence:{},noticeStatus:'draft',noticeReceipt:false,noticeResolved:false,closed:false,audit:[{text:c.title+' · 접수 확인',time:c.time+' · 관제자'}]};
}
function syncActiveCaseV2(){
  if(!state.eventId)return;
  saved.caseRuns??={};
  const run={};for(const k of runFieldsV2)run[k]=saved[k];
  saved.caseRuns[state.eventId]=run;
}
function caseRun(id){
  if(id===state.eventId)return saved;
  saved.caseRuns??={};
  return saved.caseRuns[id]??(saved.caseRuns[id]=newCaseRunV2(caseById(id)));
}
function activateCaseV2(id){
  syncActiveCaseV2();
  const run=caseRun(id);
  for(const k of runFieldsV2)saved[k]=run[k];
  state.eventId=id;
  stepDefs=caseStepsV2(caseById(id));
  state.step=Math.max(0,run.stepStates.findIndex(s=>s!=='completed'));
  state.role='operator';
  save();
}
function eventFromRunV2(c){
  if(!saved.caseRuns?.[c.id]&&state.eventId!==c.id)return c;
  const r=caseRun(c.id);return {...c,status:r.closed?'종결':r.stepStates.includes('submitted')?'검토 대기':'대응 중',color:r.closed?'gray':r.stepStates.includes('submitted')?'amber':'blue',progress:r.stepStates.filter(s=>s==='completed').length,total:5};
}
function casesEventsV2(){
  return v2Cases.map(c=>{const r=caseRun(c.id);return {...c,status:r.closed?'종결':r.stepStates.includes('submitted')?'검토 대기':'대응 중',color:r.closed?'gray':r.stepStates.includes('submitted')?'amber':'blue',progress:r.stepStates.filter(s=>s==='completed').length,total:5};});
}
function openCaseSop(id,returnRoute=state.route){
  activateCaseV2(id);state.returnRoute=returnRoute;
  $('#dialog').close();go('sop');
}
function caseProgressV2(id){
  const r=caseRun(id),defs=caseStepsV2(caseById(id)),done=r.stepStates.filter(s=>s==='completed').length;
  return `<div class="v2-progress-head"><span>${r.closed?'종결된 이벤트':'선택 이벤트의 대응 절차'}</span><strong>${done}/5 완료</strong></div><div class="mini-progress"><span style="width:${done*20}%"></span></div><ol class="v2-workflow">${defs.map((d,i)=>`<li class="${r.stepStates[i]}"><span class="v2-step-dot">${r.stepStates[i]==='completed'?icon('check'):i+1}</span><span>${d[0]}</span><small>${stepLabels[r.stepStates[i]]}</small></li>`).join('')}</ol>`;
}
function caseCardV2(c,active,action){
  const run=caseRun(c.id),status=run.closed?'종결':run.stepStates.includes('submitted')?'검토 대기':'대응 중';
  return `<button class="v2-case-card ${active?'active':''}" data-action="${action}" data-case-id="${esc(c.id)}"><span class="between"><small>${esc(c.id)}</small>${badge(status,run.closed?'gray':'blue')}</span><strong>${esc(c.title)}</strong><span>${esc(c.area)} · ${esc(c.team)}</span></button>`;
}
function v2Panel(name,body,aside='',cls=''){
  return `<section class="panel v2-panel ${cls}">${panelHead(name,aside)}${body}</section>`;
}
function v2Metric(label,value,meta,ico='grid',tone='blue'){
  return `<div class="v2-kpi"><span class="v2-kpi-label">${label}${icon(ico)}</span><strong class="${tone}">${value}</strong><small>${meta}</small></div>`;
}
function createMapV2(id,viewKey,center=[4.85,114.8],zoom=10){
  const m=L.map(id,{zoomControl:false,preferCanvas:false,scrollWheelZoom:true});maps.push(m);
  L.control.zoom({position:'bottomright',zoomInTitle:'확대',zoomOutTitle:'축소'}).addTo(m);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(m);
  const old=state.mapViews[viewKey];m.setView(old?.center||center,old?.zoom||zoom);
  m.on('moveend',()=>{const c=m.getCenter();state.mapViews[viewKey]={center:[c.lat,c.lng],zoom:m.getZoom()};});
  return m;
}
function documentUrlV2(sourceId,page=1){return `assets/ndmc-documents/${encodeURIComponent(sourceId)}.pdf#page=${page}`;}
async function loadHistoryV2(){
  try{const r=await fetch('assets/ndmc-history.json');if(r.ok)ndmcHistory=await r.json();}catch(e){console.warn('과거 재난 자료 읽기 실패',e);}
  try{const r=await fetch('assets/ndmc-districts.geojson');if(r.ok)ndmcDistricts=await r.json();}catch(e){console.warn('과거 재난 구 경계 읽기 실패',e);}
  state.historyEvent=ndmcHistory.events[0]?.id||null;
}
activateCaseV2('EVT-2026-014');
