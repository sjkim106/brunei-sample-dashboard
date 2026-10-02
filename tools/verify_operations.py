"""UI-level verification of the persistent incident workflow using a dedicated browser session."""
import json,os,subprocess,pathlib
root=pathlib.Path(__file__).resolve().parents[3]
env=dict(os.environ,npm_config_cache='/private/tmp/brunei-npm-cache')
base=['npx','--offline','agent-browser','--session','brunei-operations']
def run(*a):
 p=subprocess.run(base+list(a),env=env,text=True,capture_output=True,timeout=55)
 if p.returncode:raise RuntimeError(p.stderr or p.stdout)
 return p.stdout.strip()
def ev(s):
 raw=run('eval','(async()=>{'+s+'})()')
 for _ in range(5):
  if not isinstance(raw,str):break
  try:raw=json.loads(raw)
  except ValueError:break
 return raw
helper="""
 const delay=()=>new Promise(r=>setTimeout(r,140));
 const click=s=>{const el=document.querySelector(s);if(!el)throw Error('Missing '+s);if(el.disabled)throw Error('Disabled '+s);el.click();};
 const field=(s,v)=>{const el=document.querySelector(s);if(!el)throw Error('Missing '+s);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));};
 const assert=(v,m)=>{if(!v)throw Error(m)};
"""
run('open','http://127.0.0.1:3210/#overview')
ev("localStorage.removeItem(key);return true;")
run('reload')
checks=[]
checks.append(ev(helper+"""
 window.opsQAErrors=[];window.addEventListener('error',e=>opsQAErrors.push(e.message));
 click('[data-action=new-event]');
 field('#ops-new-domain','재난');field('#ops-new-kind','홍수');field('#ops-new-title','검증용 Tutong 신규 침수');field('#ops-new-district','Tutong');field('#ops-new-area','Benutan');field('#ops-new-note','현장 제보 확인을 위한 검증 입력');
 document.querySelector('#ops-incident-form').requestSubmit();await delay();
 window.qaIncident=state.opsCaseId;
 assert(state.route==='incident','new record detail');assert(opsSelected().status==='접수','new status received');assert(caseRun(qaIncident).stepStates.filter(x=>x==='completed').length===0,'new 0 steps');
 click('[data-action=ops-assign]');field('#ops-assign-form [name=team]','Tutong 확인팀');field('#ops-assign-form [name=reason]','지역 담당 배정 검증');document.querySelector('#ops-assign-form').requestSubmit();
 assert(opsSelected().team==='Tutong 확인팀','assignment persisted');assert(caseById(qaIncident).team==='Tutong 확인팀','SOP assignment overlay');
 click('[data-action=ops-add-action]');field('#ops-action-form [name=title]','도로 통행 확인');field('#ops-action-form [name=note]','현장 담당 확인 후 결과 기록');document.querySelector('#ops-action-form').requestSubmit();
 assert(opsPending(opsSelected()).length===1,'pending extra task');
 click('[data-action=ops-tab][data-tab=impacts]');click('[data-action=ops-add-impact]');field('#ops-impact-form [name=value]','2');field('#ops-impact-form [name=note]','검증용 주택수 입력');document.querySelector('#ops-impact-form').requestSubmit();
 assert(opsExtra(qaIncident).impacts[0].value===2,'impact snapshot');
 opsOpen(qaIncident,'actions');await delay();assert(state.route==='incident','same deep link route');
 return {test:'접수·담당·추가업무·피해·동일URL',pass:true,id:qaIncident};
"""))
print(checks[-1],flush=True)
checks.append(ev(helper+"""
 click('[data-action=ops-sop]');await delay();assert(state.route==='sop','SOP opened');
 for(let i=0;i<5;i++){
   click('[data-step="'+i+'"]');if(state.role!=='operator'){const role=document.querySelector('#sop-role');role.value='operator';role.dispatchEvent(new Event('change',{bubbles:true}));}
   click('[data-action=step-start]');field('#sop-result','검증 단계 '+i+' 수행 결과');
   for(const s of ['#sop-check-location','#sop-check-source']){const x=document.querySelector(s);x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}));}
   click('[data-action=evidence]');click('[data-action=step-submit]');click('[data-action=role-reviewer]');click('[data-action=step-approve]');
 }
 assert(saved.stepStates.every(x=>x==='completed'),'all steps reviewed');click('[data-action=closure]');assert(!document.querySelector('#dialog').open,'pending extra task blocks closure');
 click('[data-action=v2-back-context]');await delay();assert(state.route==='incident'&&state.opsCaseId===qaIncident,'context retained');
 click('[data-action=ops-complete-action]');field('#ops-complete-form [name=result]','현장 확인 완료 · 통행 확인 근거');document.querySelector('#ops-complete-form').requestSubmit();
 assert(opsPending(opsSelected()).length===0,'task completed');click('[data-action=ops-sop]');await delay();
 field('#sop-role','reviewer');click('[data-action=closure]');click('[data-action=close-incident]');assert(saved.closed,'closed');click('[data-action=v2-back-context]');await delay();assert(opsSelected().status==='종결','ledger closed status');
 return {test:'SOP 5단계·미완료업무 종결차단·업무완료·종결·상세복귀',pass:true};
"""))
print(checks[-1],flush=True)
run('reload')
checks.append(ev(helper+"""
 await delay();const c=opsSelected();assert(c?.status==='종결','reload persistent closed');assert(opsExtra(c.id).actions[0].status==='완료','reload action');assert(opsExtra(c.id).impacts.length===1,'reload impacts');
 field('#ops-global-search [name=q]','검증용 Tutong');document.querySelector('#ops-global-search').requestSubmit();await delay();assert(state.route==='events'&&opsFilterRows().length===1,'global search');
 click('[data-action=ops-clear]');opsOpen('NDMC-HIST-FLOOD-20250122');await delay();assert(opsSelected().status==='종결 미확인','historic status not invented');assert(!saved.caseRuns['NDMC-HIST-FLOOD-20250122'],'no historic SOP generated');
 click('[data-action=ops-tab][data-tab=actions]');assert(document.body.innerText.includes('Lamunin'),'imported actions retained');
 click('[data-action=ops-tab][data-tab=location]');await delay();click('[data-candidate-id=PLACE-BENUTAN]');await delay();assert(state.opsTab==='location'&&state.historyCandidate==='PLACE-BENUTAN','GIS detail linkage');
 const old=ndmcHistory.events.find(e=>e.id==='NDMC-HIST-FLOOD-20250122');assert(old.metrics.some(m=>m.value===198),'source impact retained');
 return {test:'새로고침 보존·통합검색·기존사건 상태·원문조치·GIS',pass:true};
"""))
print(checks[-1],flush=True)
for width in [1600,390]:
 run('set','viewport',str(width),'1000' if width==1600 else '844')
 for route in ['overview','events','tasks','insights','water','water-analysis','water-assets','disaster','river','weather','plans','data','incident?case=NDMC-HIST-FLOOD-20250122']:
  checks.append(ev(helper+f"location.hash={json.dumps(route)};await delay();await delay();assert(document.querySelector('h1'),'heading');return {{route:state.route,width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,heading:document.querySelector('h1').textContent}};"))
print('routes done',flush=True)
errors=ev('return window.opsQAErrors||[];')
report={'checkedAt':'2026-10-01','checks':checks,'runtimeErrors':errors,'browserErrors':run('errors','--json')}
p=root/'설계자료/화면시안/종합/운영흐름검증.json';p.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'checks':len(checks),'overflow':[c for c in checks if c.get('overflow')],'errors':errors},ensure_ascii=False),flush=True)
