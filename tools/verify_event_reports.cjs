const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const base = require('node:path').resolve(__dirname, '..');
const raw = JSON.parse(fs.readFileSync(base+'/assets/disaster-history.json','utf8'));
const sourceBefore=JSON.stringify(raw);
const ctx=vm.createContext({console,URL,URLSearchParams,crypto,innerWidth:1200,document:{addEventListener(){}},state:{route:'incident',eventId:null,mapViews:{}},saved:{events:[],caseRuns:{},stepStates:['ready','blocked','blocked','blocked','blocked'],closed:false},v2Cases:[],ndmcHistory:{events:[]},raw,localStorageData:null,routeReplacements:[],location:{pathname:'/incident',search:''},appShell(){},routes:[],adminEventInRegion(){return true;},adminEventMukim(){return null;},toast(){},$(){return {close(){}};}});
ctx.browserNavigationHistory={state:null,replaceState(_state,_title,url){ctx.routeReplacements.push(url);let parsed=new URL(url,'https://example.test');ctx.location.pathname=parsed.pathname;ctx.location.search=parsed.search;}};
vm.runInContext('function save(){localStorageData=JSON.stringify(saved)}',ctx);
for(const name of ['event-types.js','disaster-history.js','event-reports.js','operations.js']){
 let code=fs.readFileSync(base+'/'+name,'utf8');
 if(name==='operations.js')code=code.slice(0,code.indexOf('const originalShellOps=appShell;'));
 vm.runInContext(code,ctx,{filename:name});
}
vm.runInContext('disasterHistorySourceData=raw;disasterHistoryData=projectDisasterEvents(raw);ndmcHistory.events=[...disasterHistoryData.events,...disasterHistoryData.eventGroups,...disasterHistoryData.preventionPlans]',ctx);
function run(code){return vm.runInContext(code,ctx);}
const results=[];
function test(name,fn){try{fn();results.push({name,pass:true});}catch(error){results.push({name,pass:false,error:error.message});}}
function eq(actual,expected){assert.equal(actual,expected)}
function route(query){ctx.location.pathname='/incident';ctx.location.search=query;run('hydrateOperationsRoute()');return {...ctx.state,url:ctx.location.pathname+ctx.location.search};}
const parent=raw.reports[0].eventId,reportId=raw.reports[0].id,otherParent=raw.events.find(e=>e.id!==parent).id;
const newValues={eventId:parent,incidentType:'검증 나무 전도',placeName:'검증 위치',damageSummary:'검증 피해',reportedAt:'2026-10-02T09:00',district:'Tutong',team:'검증 대응대'};
ctx.values=newValues;
test('raw baseline: 17 parents, 82 children, 45 parent actions',()=>{eq(raw.events.length,17);eq(raw.reports.length,82);eq(raw.events.reduce((n,e)=>n+(e.actions||[]).length,0),45);});
test('runtime parent projection contains only 17 occurrence records',()=>{eq(run('opsRecords().length'),17);eq(run('disasterHistoryData.metadata.counts.events'),17);eq(run('disasterHistoryData.metadata.counts.reports'),82);eq(run('disasterHistoryData.metadata.counts.eventActions'),45);});
test('all original reports and locations have existing parent FK',()=>{eq(run('disasterHistoryData.reports.filter(r=>!disasterHistoryData.events.some(e=>e.id===r.eventId)).length'),0);eq(run('disasterHistoryData.locations.filter(l=>!disasterHistoryData.events.some(e=>e.id===l.eventId)).length'),0);});
test('all legacy report bookmarks normalize to parent + report',()=>{for(const r of raw.reports){const s=route('?case='+encodeURIComponent(r.id)+'&tab=actions');eq(s.opsCaseId,r.eventId);eq(s.opsReportId,r.id);eq(s.opsTab,'reports');eq(new URLSearchParams(ctx.location.search).get('case'),r.eventId);eq(new URLSearchParams(ctx.location.search).get('report'),r.id);eq(new URLSearchParams(ctx.location.search).has('tab'),false);}});
test('sibling report mismatch is removed and parent retained',()=>{const s=route('?case='+encodeURIComponent(otherParent)+'&report='+encodeURIComponent(reportId));eq(s.opsCaseId,otherParent);eq(s.opsReportId,null);eq(s.opsTab,'summary');eq(new URLSearchParams(ctx.location.search).has('report'),false);});
test('invalid report FK rejects without appending',()=>{const before=run('opsAllReports().length');ctx.badValues={...newValues,eventId:'missing-parent'};assert.throws(()=>run('opsCreateReport(badValues)'));eq(run('opsAllReports().length'),before);});
test('context group rejects report creation',()=>{const group=raw.eventGroups[0];assert.ok(group);ctx.badValues={...newValues,eventId:group.id};assert.throws(()=>run('opsCreateReport(badValues)'));});
test('valid report FK creates child, keeps 17 parents and 45 source actions',()=>{run('newReport=opsCreateReport(values)');eq(run('newReport.eventId'),parent);eq(run('opsAllReports().length'),83);eq(run('opsRecords().length'),17);eq(run('disasterHistoryData.events.reduce((n,e)=>n+(e.actions||[]).length,0)'),45);eq(run('dhReportsForEvent(newReport.eventId).some(r=>r.id===newReport.id)'),true);});
test('report child and audit change persist in local snapshot',()=>{const persisted=JSON.parse(ctx.localStorageData);eq(persisted.operations.reports.length,1);eq(persisted.operations.reports[0].eventId,parent);eq(persisted.operations.records[parent].changes.length,1);});
test('unknown report rejects update without appending',()=>{ctx.update={reportId:'missing-child',status:'처리 완료',at:'2026-10-02T10:00',team:'검증 대응대',outcome:'현장 처리 완료'};assert.throws(()=>run('opsAppendReportUpdate(update)'));eq(run('saved.operations.reportUpdates?.length||0'),0);});
test('report processing before receipt rejects',()=>{ctx.update={...ctx.update,reportId:run('newReport.id'),at:'2026-10-02T08:00'};assert.throws(()=>run('opsAppendReportUpdate(update)'));});
test('child completion leaves parent status + source report unchanged',()=>{const parentStatus=run('opsGet(newReport.eventId).status'),originalChild=run('JSON.stringify(newReport)');ctx.update={...ctx.update,at:'2026-10-02T10:00'};run('newUpdate=opsAppendReportUpdate(update)');eq(run('newUpdate.eventId'),parent);eq(run('opsReportStatus(newReport)'),'처리 완료');eq(run('opsGet(newReport.eventId).status'),parentStatus);eq(run('JSON.stringify(newReport)'),originalChild);eq(run('saved.closed'),false);});
test('processing update + second audit change persist',()=>{const persisted=JSON.parse(ctx.localStorageData);eq(persisted.operations.reportUpdates.length,1);eq(persisted.operations.reportUpdates[0].reportId,run('newReport.id'));eq(persisted.operations.records[parent].changes.length,2);});
test('snapshot round-trip retains children and processing status',()=>{run('saved=JSON.parse(localStorageData)');eq(run('opsReportStatus(opsReportById(newReport.id))'),'처리 완료');eq(run('dhReportsForEvent(newReport.eventId).some(r=>r.id===newReport.id)'),true);});
test('live parent completion unaffected by child processing',()=>{run(`saved.events.push({id:'TEST-LIVE',title:'검증 재난',type:'재난',hazard:'강풍',area:'Tutong',district:'Tutong',status:'신규 접수',time:'08:00'});saved.caseRuns['TEST-LIVE']={closed:false,stepStates:['ready','blocked','blocked','blocked','blocked']}`);ctx.liveValues={...newValues,eventId:'TEST-LIVE'};run('liveReport=opsCreateReport(liveValues)');const before=run('JSON.stringify(saved.caseRuns["TEST-LIVE"])');ctx.liveUpdate={...ctx.update,reportId:run('liveReport.id')};run('opsAppendReportUpdate(liveUpdate)');eq(run('JSON.stringify(saved.caseRuns["TEST-LIVE"])'),before);eq(run('opsGet("TEST-LIVE").status'),'접수');});
test('water event rejects report creation',()=>{run(`saved.events.push({id:'TEST-WATER',title:'검증 수도',type:'수도',area:'Tutong',status:'신규 접수',time:'08:00'})`);ctx.badValues={...newValues,eventId:'TEST-WATER'};assert.throws(()=>run('opsCreateReport(badValues)'));});
test('raw source remains byte-for-byte equal after all operations',()=>{eq(JSON.stringify(raw),sourceBefore);eq(run('JSON.stringify(disasterHistorySourceData)'),sourceBefore);eq(run('JSON.stringify(disasterHistoryData.reports)'),JSON.stringify(raw.reports));});
test('common registry search finds parent for source child ID, location and dispatch team',()=>{for(const q of [raw.reports[0].id,raw.reports[0].placeName,raw.reports[0].dispatchUnits[0]]){ctx.state.opsQuery=q;eq(run('opsFilterRows().some(c=>c.id===raw.reports[0].eventId)'),true);}});
ctx.esc=v=>String(v??'');ctx.badge=(text)=>text;ctx.adminDistrictLabel=v=>v;ctx.render=()=>{};ctx.go=()=>{};
test('list table reflects locally completed child status',()=>{const html=run('dhReportTable(newReport.eventId)');const row=html.split('<tr').find(r=>r.includes(run('newReport.id')));assert.ok(row);assert.ok(!row.includes('처리 완료 미확인'),'Completed local child row still displays 처리 완료 미확인');});
test('live local report without GIS has no map button and action retains selection',()=>{ctx.state.route='disaster';const before=JSON.stringify({event:ctx.state.dhEvent,report:ctx.state.dhReport,location:ctx.state.dhLocation});const html=run('dhReportTable(liveReport.eventId)');assert.ok(!html.includes('data-action="dh-select-report"'));run('handleDisasterHistory("dh-select-report",{dataset:{id:liveReport.id}})');eq(JSON.stringify({event:ctx.state.dhEvent,report:ctx.state.dhReport,location:ctx.state.dhLocation}),before);});
test('impossible calendar date rejects report creation',()=>{ctx.badValues={...newValues,reportedAt:'2026-02-31T09:00'};assert.throws(()=>run('opsCreateReport(badValues)'));});
test('impossible processing calendar date rejects update',()=>{ctx.invalidUpdate={reportId:raw.reports[0].id,status:'처리 완료',at:'2026-02-30T09:00',team:'검증',outcome:'검증'};assert.throws(()=>run('opsAppendReportUpdate(invalidUpdate)'));});
test('zero calendar month and hour 24 reject report creation',()=>{for(const date of ['2026-00-12T09:00','2026-13-12T09:00','2026-10-02T24:00','2026-10-02T09:60']){ctx.badValues={...newValues,reportedAt:date};assert.throws(()=>run('opsCreateReport(badValues)'),date);}});
test('valid leap date accepted and non-leap date rejected',()=>{ctx.badValues={...newValues,reportedAt:'2024-02-29T09:00'};eq(run('opsCreateReport(badValues).reportedAt'),'2024-02-29T09:00+08:00');ctx.badValues={...newValues,reportedAt:'2025-02-29T09:00'};assert.throws(()=>run('opsCreateReport(badValues)'));});
console.log(JSON.stringify({results,total:results.length,passed:results.filter(r=>r.pass).length,sourceCounts:{events:raw.events.length,reports:raw.reports.length,actions:raw.events.reduce((n,e)=>n+(e.actions||[]).length,0)},persistedBytes:ctx.localStorageData.length},null,2));

if(results.some(result=>!result.pass))process.exitCode=1;
