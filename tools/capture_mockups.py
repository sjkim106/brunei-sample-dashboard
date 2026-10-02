"""Capture the current Korean operating workspace in an isolated browser session."""
import json,os,subprocess,pathlib
root=pathlib.Path(__file__).resolve().parents[3]
out=root/'설계자료/화면시안/종합'
out.mkdir(parents=True,exist_ok=True)
env=dict(os.environ,npm_config_cache='/private/tmp/brunei-npm-cache')
base=['npx','--offline','agent-browser','--session','brunei-operating-capture']
def run(*a):
 p=subprocess.run(base+list(a),env=env,text=True,capture_output=True,timeout=55)
 if p.returncode:raise RuntimeError(p.stderr or p.stdout)
 return p.stdout.strip()
def decoded(x):
 for _ in range(5):
  if not isinstance(x,str):break
  try:x=json.loads(x)
  except ValueError:break
 return x
def ev(s):return decoded(run('eval','(async()=>{'+s+'})()'))
run('open','http://127.0.0.1:3210/#overview')
ev("localStorage.removeItem(key);return true;")
run('reload');run('set','viewport','1600','1000')
ev("window.captureErrors=[];window.addEventListener('error',e=>captureErrors.push(e.message));return true;")
shots=[
 ('overview','01_통합상황판',''),('water','02_수도운영관제',''),('water-analysis','03_구역분석',''),('water-assets','04_자산누수이력',''),('disaster','05_재난대응관제',''),
 ('events','06_사건원장',''),('incident?case=NDMC-HIST-FLOOD-20250122','07_사건상세_개요',"state.opsTab='summary';render();"),
 ('incident?case=NDMC-HIST-FLOOD-20250122','08_사건상세_대응조치',"document.querySelector('[data-tab=actions]').click();"),
 ('incident?case=NDMC-HIST-FLOOD-20250122','09_사건상세_피해복구',"document.querySelector('[data-tab=impacts]').click();"),
 ('incident?case=NDMC-HIST-FLOOD-20250122','10_사건상세_GIS',"document.querySelector('[data-tab=location]').click();"),
 ('tasks','11_대응업무',''),('insights','12_이력분석',''),('events','13_사건접수',"document.querySelector('[data-action=new-event]').click();"),
 ('river','15_하천관측',"document.querySelector('#dialog').close();"),('weather','16_기상정보',''),('plans','17_예방계획',''),('history','18_관측이력','')]
checks=[]
for route,name,extra in shots:
 checks.append(ev(f"location.hash={json.dumps(route)};await new Promise(r=>setTimeout(r,350));{extra}await new Promise(r=>setTimeout(r,350));window.scrollTo(0,0);return {{route:state.route,heading:document.querySelector('h1').textContent,overflow:document.documentElement.scrollWidth>innerWidth}};"))
 run('screenshot',str(out/(name+'.png')))
 print(name,flush=True)
run('set','viewport','390','844')
mobile=ev("location.hash='incident?case=NDMC-HIST-FLOOD-20250122';await new Promise(r=>setTimeout(r,350));state.opsTab='summary';render();await new Promise(r=>setTimeout(r,300));window.scrollTo(0,0);return {width:document.documentElement.scrollWidth,viewport:innerWidth,errors:window.captureErrors};")
run('screenshot',str(out/'14_모바일.png'))
(out/'화면검증.json').write_text(json.dumps({'capturedAt':'2026-10-01','desktop':'1600x1000','checks':checks,'mobile':mobile,'errors':decoded(run('errors','--json'))},ensure_ascii=False,indent=2)+'\n')
print('CAPTURE_COMPLETE',mobile,flush=True)
