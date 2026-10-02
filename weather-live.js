'use strict';

// District representative locations, not district averages or physical stations.
const weatherLocations = [
  {id:'brunei-muara',district:'브루나이무아라',name:'반다르스리브가완',en:'Bandar Seri Begawan',lat:4.9031,lon:114.9398},
  {id:'belait',district:'블라잇',name:'쿠알라블라잇',en:'Kuala Belait',lat:4.5833,lon:114.1833},
  {id:'tutong',district:'투통',name:'투통',en:'Tutong',lat:4.8028,lon:114.6492},
  {id:'temburong',district:'템부롱',name:'방아르',en:'Bangar',lat:4.7086,lon:115.0717},
];
const liveWeather = {rows:[],fetchedAt:null,attemptedAt:0,loading:false,error:null};
state.weatherLocation ??= weatherLocations[0].id;
const WEATHER_REFRESH_MS = 10 * 60 * 1000;
function weatherApiUrl() {
  return 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude:weatherLocations.map(x=>x.lat).join(','),longitude:weatherLocations.map(x=>x.lon).join(','),
    current:'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly:'temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m',
    daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
    timezone:'Asia/Brunei',wind_speed_unit:'ms',forecast_days:'7',
  });
}
function weatherTime(value,day=true) {
  if(!value)return '—';
  const d = new Date(typeof value==='string' && !/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value+'+08:00' : value);
  if(!Number.isFinite(d.getTime()))return '—';
  return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Brunei',...(day?{month:'2-digit',day:'2-digit'}:{}),hour:'2-digit',minute:'2-digit',hour12:false}).format(d);
}
function weatherValue(n,digits=0) { return typeof n==='number'&&Number.isFinite(n)?n.toFixed(digits):'—'; }
function weatherDescription(code) {
  if(code==null)return '기상 정보 없음';
  return ({0:'맑음',1:'대체로 맑음',2:'구름 조금',3:'흐림',45:'안개',48:'착빙 안개',51:'약한 이슬비',53:'이슬비',55:'강한 이슬비',56:'어는 이슬비',57:'강한 어는 이슬비',61:'약한 비',63:'비',65:'강한 비',66:'어는 비',67:'강한 어는 비',71:'약한 눈',73:'눈',75:'강한 눈',77:'싸락눈',80:'약한 소나기',81:'소나기',82:'강한 소나기',85:'눈 소나기',86:'강한 눈 소나기',95:'뇌우',96:'우박 동반 뇌우',99:'강한 우박 동반 뇌우'})[code]||'기상 코드 '+code;
}
function weatherWind(degrees) {
  return Number.isFinite(degrees)?['북','북동','동','남동','남','남서','서','북서'][Math.round(degrees/45)%8]:'—';
}
function weatherStale() {
  return !!liveWeather.fetchedAt && (Date.now()-liveWeather.fetchedAt>WEATHER_REFRESH_MS*2 || liveWeather.rows.some(row=>Date.now()-new Date(row.current.time+'+08:00').getTime()>3*60*60*1000));
}
function weatherConnection() {
  if(liveWeather.loading)return {label:'수신 중',color:'blue'};
  if(liveWeather.error)return {label:liveWeather.rows.length?'갱신 실패':'연결 실패',color:'amber'};
  if(weatherStale())return {label:'이전 수신 자료',color:'amber'};
  return liveWeather.rows.length?{label:'연결됨',color:'teal'}:{label:'조회 대기',color:'gray'};
}
async function fetchLiveWeather(force=false) {
  if(liveWeather.loading || (!force && Date.now()-liveWeather.attemptedAt<(liveWeather.error?30000:WEATHER_REFRESH_MS)))return;
  liveWeather.loading=true;liveWeather.attemptedAt=Date.now();liveWeather.error=null;
  if(['weather','data'].includes(state.route))render();
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000);
  try {
    const res=await fetch(weatherApiUrl(),{signal:controller.signal});
    if(!res.ok)throw Error('HTTP '+res.status);
    const rows=await res.json();
    if(!Array.isArray(rows)||rows.length!==weatherLocations.length||rows.some(r=>!r.current?.time||!Array.isArray(r.hourly?.time)||!Array.isArray(r.daily?.time)||r.utc_offset_seconds!==28800))throw Error('응답 형식 확인 필요');
    liveWeather.rows=rows.map((row,i)=>({...row,locationId:weatherLocations[i].id}));
    liveWeather.fetchedAt=Date.now();
  } catch(error) {
    liveWeather.error=error.name==='AbortError'?'응답 시간이 초과되었습니다.':error.message==='Failed to fetch'?'네트워크 연결을 확인해 주세요.':String(error.message);
  } finally {
    clearTimeout(timeout);liveWeather.loading=false;
    if(['weather','data'].includes(state.route))render();
  }
}
function weatherHourlyRows(row) {
  if(!row?.hourly)return [];
  // API local ISO strings all share Asia/Brunei. Include the current hour.
  const from=row.current.time.slice(0,13)+':00';
  return row.hourly.time.map((time,i)=>({time,...Object.fromEntries(Object.entries(row.hourly).filter(([k])=>k!=='time').map(([k,v])=>[k,v[i]]))})).filter(x=>x.time>=from).slice(0,24);
}
function weatherHourlyChart(rows) {
  const vals=rows.map(x=>x.temperature_2m).filter(x=>typeof x==='number'&&Number.isFinite(x));
  if(!vals.length)return '<div class="weather-api-empty">시간별 기온 자료가 없습니다.</div>';
  const min=Math.floor(Math.min(...vals)-1),max=Math.ceil(Math.max(...vals)+1),x=i=>42+i*720/Math.max(1,rows.length-1),y=t=>145-(t-min)/(max-min)*110;
  const segments=[];let points=[];
  rows.forEach((r,i)=>{if(Number.isFinite(r.temperature_2m))points.push(`${x(i)},${y(r.temperature_2m)}`);else{if(points.length)segments.push(points);points=[];}});if(points.length)segments.push(points);
  return `<svg class="weather-api-chart" viewBox="0 0 790 178" role="img" aria-label="향후 24시간 기온 추이"><title>시간별 기온 · 섭씨 ${min}도에서 ${max}도 범위</title>${[min,(min+max)/2,max].map(n=>`<line x1="42" x2="762" y1="${y(n)}" y2="${y(n)}"/><text x="3" y="${y(n)+4}">${n}°</text>`).join('')}${segments.map(s=>`<polyline points="${s.join(' ')}"/>`).join('')}${rows.map((r,i)=>i%4===0||i===rows.length-1?`<text x="${x(i)}" y="170" text-anchor="middle">${esc(r.time.slice(11,16))}</text>`:'').join('')}</svg>`;
}
function weatherCurrent(row,loc) {
  if(!row)return `<section class="panel weather-api-empty">${icon('cloud')}<h2>${liveWeather.loading||!liveWeather.attemptedAt?'기상 정보를 가져오는 중입니다.':'기상 정보를 불러오지 못했습니다.'}</h2><p>브루나이 4개 지역의 현재 기상과 예보</p></section>`;
  const c=row.current,d=row.daily,hours=weatherHourlyRows(row);
  const metric=(label,value,unit)=>`<div><span>${label}</span><strong>${value}<small>${unit}</small></strong></div>`;
  return `<div class="weather-api-main"><section class="panel weather-api-current"><div class="between"><div><span class="weather-api-eyebrow">${esc(loc.district)}</span><h2>${esc(loc.name)}</h2><p>${esc(loc.en)}</p></div>${icon(c.weather_code<2?'sun':'cloud')}</div><div class="weather-api-temperature">${weatherValue(c.temperature_2m,1)}<small>℃</small></div><h3>${esc(weatherDescription(c.weather_code))}</h3><p>체감 ${weatherValue(c.apparent_temperature,1)}℃ · 최저 ${weatherValue(d.temperature_2m_min?.[0],1)}° / 최고 ${weatherValue(d.temperature_2m_max?.[0],1)}°</p><div class="weather-api-current-time">기준 ${weatherTime(c.time)} BNT</div><div class="weather-api-metrics">${metric('습도',weatherValue(c.relative_humidity_2m),'%')}${metric('풍속',weatherValue(c.wind_speed_10m,1),'m/s')}${metric('풍향',weatherWind(c.wind_direction_10m),'')}${metric('강수량 · 15분',weatherValue(c.precipitation,1),'mm')}${metric('돌풍',weatherValue(c.wind_gusts_10m,1),'m/s')}${metric('해면기압',weatherValue(c.pressure_msl,1),'hPa')}</div></section><section class="panel weather-api-outlook">${panelHead('24시간 기온·강수 전망','<button class="btn small ghost" data-weather="hourly">시간별 상세</button>','chart')}<div class="panel-body">${weatherHourlyChart(hours)}<div class="weather-api-hours">${hours.filter((_,i)=>i%4===0).map(r=>`<div><small>${esc(r.time.slice(11,16))}</small>${icon(r.weather_code<2?'sun':'cloud')}<strong>${weatherValue(r.temperature_2m,1)}°</strong><span>강수 ${weatherValue(r.precipitation_probability)}%</span><small>${weatherValue(r.precipitation,1)} mm</small></div>`).join('')}</div></div></section></div>`;
}
function weatherHourly(row) {
  const rows=weatherHourlyRows(row);
  return `<section class="panel">${panelHead('시간별 예보 · 기준시각부터 24시간','<span class="subtle">BNT · UTC+8</span>','clock')}<div class="panel-body">${weatherHourlyChart(rows)}</div><div class="table-scroll"><table><thead><tr><th>대상 시각</th><th>날씨</th><th>기온</th><th>습도</th><th>강수확률</th><th>강수량</th><th>풍속</th></tr></thead><tbody>${rows.map(r=>`<tr><th>${weatherTime(r.time)}</th><td>${esc(weatherDescription(r.weather_code))}</td><td>${weatherValue(r.temperature_2m,1)} ℃</td><td>${weatherValue(r.relative_humidity_2m)} %</td><td>${weatherValue(r.precipitation_probability)} %</td><td>${weatherValue(r.precipitation,1)} mm</td><td>${weatherValue(r.wind_speed_10m,1)} m/s</td></tr>`).join('')||'<tr><td colspan="7">시간별 자료를 받지 못했습니다.</td></tr>'}</tbody></table></div></section>`;
}
function weatherWeekly(row) {
  const d=row?.daily,today=new Date(Date.now()+8*60*60*1000).toISOString().slice(0,10);
  const heading=d?.time[0]===today?'7일 예보 · 오늘 포함':d?.time[0]?'7일 예보 · '+d.time[0]+' 기준':'7일 예보';
  return `<section class="panel">${panelHead(heading,'<span class="subtle">브루나이 현지 날짜</span>','cloud')}<div class="weather-api-week">${d?.time.map((time,i)=>`<article><h3>${time===today?'오늘':esc(time.slice(5).replace('-','/'))}</h3><small>${['일','월','화','수','목','금','토'][new Date(time+'T12:00:00+08:00').getUTCDay()]}요일</small>${icon(d.weather_code[i]<2?'sun':'cloud')}<strong>${esc(weatherDescription(d.weather_code[i]))}</strong><p><b>${weatherValue(d.temperature_2m_max[i],1)}°</b> / ${weatherValue(d.temperature_2m_min[i],1)}°</p><dl><dt>강수확률</dt><dd>${weatherValue(d.precipitation_probability_max[i])}%</dd><dt>총강수량</dt><dd>${weatherValue(d.precipitation_sum[i],1)} mm</dd><dt>최대풍속</dt><dd>${weatherValue(d.wind_speed_10m_max[i],1)} m/s</dd></dl></article>`).join('')||'<p>주간 예보를 받지 못했습니다.</p>'}</div></section>`;
}
weather=function() {
  if(!liveWeather.loading && Date.now()-liveWeather.attemptedAt>(liveWeather.error?30000:WEATHER_REFRESH_MS))queueMicrotask(()=>fetchLiveWeather());
  const loc=weatherLocations.find(x=>x.id===state.weatherLocation)||weatherLocations[0],row=liveWeather.rows.find(x=>x.locationId===loc.id),connection=weatherConnection();
  const tabs=[['current','현재 기상'],['hourly','24시간 예보'],['weekly','7일 예보'],['warning','기상·해상 경보'],['radar','레이더']];
  const content=state.weatherTab==='current'?weatherCurrent(row,loc):state.weatherTab==='hourly'?weatherHourly(row):state.weatherTab==='weekly'?weatherWeekly(row):`<section class="panel weather-api-empty">${icon(state.weatherTab==='warning'?'alert':'layers')}<h2>${state.weatherTab==='warning'?'공식 기상·해상 경보 연결 대기':'레이더 영상 연결 대기'}</h2><p>${state.weatherTab==='warning'?'BruneiWX 공식 경보 응답이 아직 확보되지 않았습니다.':'Open-Meteo에서는 레이더 영상을 제공하지 않습니다.'}</p><a class="btn" href="/data">연동 상태 보기</a></section>`;
  return `<div class="weather-api-page">${title('기상 정보','브루나이 지역별 현재 기상과 예보',`<button class="btn" data-weather-refresh ${liveWeather.loading?'disabled':''}>${icon('refresh')}${liveWeather.loading?'갱신 중':'새로고침'}</button>`)}<div class="weather-api-status" role="status">${badge(connection.label,connection.color)}<strong>Open-Meteo</strong><span>${liveWeather.fetchedAt?'수신 '+weatherTime(liveWeather.fetchedAt)+' BNT':'기상 API 조회'} · 10분마다 갱신</span>${liveWeather.error?`<span class="weather-api-error">${esc(liveWeather.error)} ${liveWeather.rows.length?'이전 수신 자료를 표시합니다.':''}</span>`:weatherStale()?'<span class="weather-api-error">기준시각이 오래된 자료입니다. 새로고침으로 다시 확인해 주세요.</span>':''}</div><div class="weather-api-regions">${weatherLocations.map(l=>{const r=liveWeather.rows.find(x=>x.locationId===l.id);return `<button class="${l.id===loc.id?'active':''}" data-weather-location="${l.id}" aria-pressed="${l.id===loc.id}"><span><strong>${esc(l.district)}</strong><small>${esc(l.name)}</small></span><span><b>${weatherValue(r?.current.temperature_2m,1)}°</b><small>${r?esc(weatherDescription(r.current.weather_code)):'수신 대기'}</small></span></button>`;}).join('')}</div><div class="tab-bar">${tabs.map(([key,label])=>`<button class="tab ${state.weatherTab===key?'active':''}" data-weather="${key}">${label}</button>`).join('')}</div>${content}<footer class="weather-api-source"><span>각 구의 대표 지점 기준 · 모델 기반 기상 · 모든 시각 BNT (UTC+8)</span><a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo</a></footer></div>`;
};
document.addEventListener('click',event=>{
  const locationButton=event.target.closest('[data-weather-location]');
  if(locationButton){state.weatherLocation=locationButton.dataset.weatherLocation;render();}
  if(event.target.closest('[data-weather-refresh]'))fetchLiveWeather(true);
});
setInterval(()=>{if(state.route==='weather'&&document.visibilityState==='visible')fetchLiveWeather();},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&state.route==='weather')fetchLiveWeather();});
