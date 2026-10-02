'use strict';

// Reports are children of a disaster event. Imported rows remain immutable;
// new reports and subsequent processing records use separate local stores.
function opsLocalReports(){return saved.operations?.reports||[];}
function opsAllReports(){return [...disasterHistoryData.reports,...opsLocalReports()];}
function opsReportById(id){return opsAllReports().find(report=>report.id===id)||null;}
function opsReportUpdates(id){return (saved.operations?.reportUpdates||[]).filter(update=>update.reportId===id);}
function opsReportStatus(report){return opsReportUpdates(report.id).at(-1)?.status||(report.completedAt?'처리 완료':report.outcomeCode==='pending'?'접수':'처리 확인 필요');}
function opsValidReportTime(value){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value||''))return false;
 const parsed=Date.parse(value+'+08:00');
 return Number.isFinite(parsed)&&new Date(parsed+8*60*60*1000).toISOString().slice(0,16)===value;
}
function opsReportSearchText(eventId){return dhReportsForEvent(eventId).map(r=>[r.id,r.reportNumber,r.incidentType,r.placeName,r.district,r.mukimName,...(r.dispatchUnits||[])].join(' ')).join(' ');}
function opsIncidentUrl(id,tab='summary',reportId=null){
 const params=new URLSearchParams({case:id});
 if(reportId)params.set('report',reportId);else if(tab!=='summary')params.set('tab',tab);
 return 'incident?'+params;
}
function opsOpenReport(id){
 const report=opsReportById(id);
 if(!report||!opsGet(report.eventId)){toast('연결된 신고를 찾을 수 없습니다.');return;}
 opsOpen(report.eventId,'reports',report.id);
}
function opsChooseTab(tab){
 state.opsTab=tab;state.opsReportId=null;
 go(opsIncidentUrl(state.opsCaseId,tab));
}
function opsDetailReports(c){
 const reports=dhReportsForEvent(c.id),report=reports.find(r=>r.id===state.opsReportId);
 if(!report)return opsSection('신고 데이터',`<div class="ops-section-body"><div class="report-summary"><strong>${reports.length}<small>연결 신고</small></strong><strong>${reports.filter(r=>opsReportStatus(r)==='처리 완료').length}<small>처리 완료 기록</small></strong><strong>${reports.filter(r=>opsReportStatus(r)!=='처리 완료').length}<small>접수·확인 대상</small></strong></div></div>${dhReportTable(c.id)}`,opsButton('신고 등록','ops-report-new',c.id,'','primary small'));
 const updates=opsReportUpdates(report.id),legacy=opsExtra(report.id);
 const source=report.sourceId?dhReportFacts(report):`<div class="dh-report-detail"><h3>${esc(report.placeName)}</h3><dl class="ops-facts"><div><dt>신고 유형</dt><dd>${esc(report.incidentType)}</dd></div><div><dt>신고 시각</dt><dd>${esc(opsDate(report.reportedAt))} BNT</dd></div><div><dt>행정구</dt><dd>${esc(adminDistrictLabel(report.district))}</dd></div><div><dt>담당·출동대</dt><dd>${esc(report.dispatchUnits.join(' · ')||'미배정')}</dd></div></dl><h4>신고 내용·피해</h4><p>${esc(report.damageSummary)}</p><p class="ops-muted">브라우저에 등록한 신고 · ${esc(report.id)}</p></div>`;
 return opsSection('신고 상세',`<div class="ops-section-body"><div class="report-breadcrumb">${opsButton('← 신고 목록','ops-report-list',c.id)}<span>${esc(report.id)}</span>${badge(opsReportStatus(report),opsReportStatus(report)==='처리 완료'?'teal':'amber')}</div>${source}</div>`,opsButton('처리 기록','ops-report-update',report.id,'','primary small'))
  +opsSection('신고 처리 이력',`<div class="ops-timeline">${updates.slice().reverse().map(update=>`<div class="ops-timeline-item"><span class="ops-timeline-dot"></span><time>${esc(opsDate(update.at))} BNT · ${esc(update.team)}</time><strong>${esc(update.status)}</strong><p>${esc(update.outcome)}</p></div>`).join('')}${(legacy.actions||[]).map(a=>`<div class="ops-timeline-item"><span class="ops-timeline-dot"></span><time>${esc(opsDate(a.at))}</time><strong>${esc(a.title)}</strong><p>${esc(a.note||a.result||'')}</p></div>`).join('')||''}${!updates.length&&!legacy.actions?.length?'<div class="ops-empty">추가 처리 기록이 없습니다.</div>':''}</div>`)
  +opsSection('이벤트 연결',`<div class="ops-section-body"><p>${esc(c.title)}</p><div class="report-detail-actions">${opsButton('이벤트 개요','ops-open',c.id)}${dhReportLocation(report)?opsButton('GIS에서 보기','dh-select-report',report.id):''}</div><p class="ops-muted">신고 처리 상태와 재난 이벤트의 SOP·종결 상태는 각각 관리합니다.</p></div>`);
}
function opsReportForm(eventId){
 const c=opsGet(eventId);if(!c||c.domain!=='재난'||c.contextOnly)return;
 modal('이벤트에 신고 등록',`<div class="modal-meta">${esc(c.title)} · ${esc(c.id)}</div><form id="ops-report-form" class="modal-form"><input type="hidden" name="eventId" value="${esc(c.id)}"><label>신고 유형<input class="control" name="incidentType" required maxlength="100" placeholder="예: 나무 전도, 주택 침수"></label><div class="form-row"><label>신고 시각 · 브루나이 시간<input type="datetime-local" name="reportedAt" required value="${opsLocalTime()}"></label><label>행정구<select name="district">${OPS_DISTRICTS.map(d=>`<option ${c.districts[0]===d?'selected':''}>${d}</option>`).join('')}</select></label></div><label>신고 위치<input class="control" name="placeName" required maxlength="200" placeholder="마을·도로·시설명"></label><label>담당·출동대<input class="control" name="team" maxlength="120" placeholder="미정이면 비워두세요"></label><label>신고 내용·피해<textarea name="damageSummary" required maxlength="4000"></textarea></label></form>`,button('취소','close-modal')+'<button class="btn primary" type="submit" form="ops-report-form">신고 저장</button>');
}
function opsReportUpdateForm(reportId){
 const report=opsReportById(reportId);if(!report)return;
 modal('신고 처리 기록',`<div class="modal-meta">${esc(report.placeName)} · ${esc(report.id)}</div><form id="ops-report-update-form" class="modal-form"><input type="hidden" name="reportId" value="${esc(report.id)}"><div class="form-row"><label>처리 상태<select name="status">${['접수','대응 중','처리 완료'].map(status=>`<option ${status===opsReportStatus(report)?'selected':''}>${status}</option>`).join('')}</select></label><label>기록 시각 · 브루나이 시간<input type="datetime-local" name="at" required value="${opsLocalTime()}"></label></div><label>담당·출동대<input class="control" name="team" required maxlength="120" value="${esc(opsReportUpdates(reportId).at(-1)?.team||(report.dispatchUnits||[]).join(' · '))}"></label><label>조치 내용·확인 결과<textarea name="outcome" required maxlength="4000"></textarea></label></form>`,button('취소','close-modal')+'<button class="btn primary" type="submit" form="ops-report-update-form">처리 기록 저장</button>');
}
function opsCreateReport(values){
 const c=opsGet(values.eventId);
 if(!c||c.domain!=='재난'||c.contextOnly)throw new Error('신고를 연결할 재난 이벤트를 선택하세요.');
 if(!values.incidentType||!values.placeName||!values.damageSummary||!values.reportedAt||!OPS_DISTRICTS.includes(values.district))throw new Error('신고 유형·시각·지역·내용을 입력하세요.');
 if(!opsValidReportTime(values.reportedAt))throw new Error('신고 시각을 확인하세요.');
 const report={id:'RPT-'+crypto.randomUUID().toUpperCase(),eventId:c.id,reportNumber:Math.max(0,...dhReportsForEvent(c.id).map(r=>Number(r.reportNumber)||0))+1,hazardCode:c.hazardCode,incidentType:values.incidentType,reportedAt:values.reportedAt+'+08:00',completedAt:null,district:values.district,placeName:values.placeName,dispatchUnits:values.team?[values.team]:[],damageSummary:values.damageSummary,outcome:'처리 전',outcomeCode:'pending',sourceKind:'local_entry',createdAt:opsNow(),references:[],notes:[],mukimId:null,mukimName:null};
 (opsStore().reports??=[]).push(report);
 opsAddChange(c.id,'하위 신고 등록 · '+report.id+' · '+report.placeName);
 return report;
}
function opsAppendReportUpdate(values){
 const report=opsReportById(values.reportId);
 if(!report||!opsGet(report.eventId))throw new Error('신고를 찾을 수 없습니다.');
 if(!['접수','대응 중','처리 완료'].includes(values.status)||!values.outcome||!values.team||!values.at)throw new Error('처리 상태·시각·담당·결과를 입력하세요.');
 const at=values.at+'+08:00';
 if(!opsValidReportTime(values.at)||Date.parse(at)<Date.parse(report.reportedAt))throw new Error('처리 시각은 유효한 날짜로, 신고 시각 이후로 입력하세요.');
 const update={id:crypto.randomUUID(),eventId:report.eventId,reportId:report.id,status:values.status,at,team:values.team,outcome:values.outcome,createdAt:opsNow()};
 (opsStore().reportUpdates??=[]).push(update);
 opsAddChange(report.eventId,'신고 처리 기록 · '+report.id+' · '+values.status);
 return update;
}
function handleEventReports(action,el){
 if(action==='ops-report-new'){opsReportForm(el.dataset.id);return true;}
 if(action==='ops-report-list'){opsChooseTab('reports');return true;}
 if(action==='ops-report-update'){opsReportUpdateForm(el.dataset.id);return true;}
 return false;
}
document.addEventListener('submit',event=>{
 if(!['ops-report-form','ops-report-update-form'].includes(event.target.id))return;
 event.preventDefault();event.stopImmediatePropagation();
 const values=Object.fromEntries([...new FormData(event.target)].map(([key,value])=>[key,String(value).trim()]));
 try{
  const report=event.target.id==='ops-report-form'?opsCreateReport(values):opsReportById(opsAppendReportUpdate(values).reportId);
  $('#dialog').close();opsOpenReport(report.id);toast('이벤트의 하위 신고에 기록했습니다.');
 }catch(error){toast(error.message);}
},true);
