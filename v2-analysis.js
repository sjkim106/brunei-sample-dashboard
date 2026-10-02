'use strict';

// Independent display fixtures. These IDs and positions are never assigned to
// the supplied leak records or assets. Scores are examples, not probabilities.
const v2AnalysisZones = ['Gadong', 'Lambak A', 'Lambak B'];
const v2AnalysisFixtures = [
  { id:'DEMO-G-01', zone:'Gadong', name:'점검지 G-01', at:[4.9049,114.9174], trend:[31,33,36,39,42,40,42], reason:'유량 변화 확인 흐름 예시' },
  { id:'DEMO-G-02', zone:'Gadong', name:'점검지 G-02', at:[4.9118,114.9327], trend:[35,36,40,42,45,44,46], reason:'압력 변동 검토 흐름 예시' },
  { id:'DEMO-G-03', zone:'Gadong', name:'점검지 G-03', at:[4.9161,114.9188], trend:[28,26,29,30,28,32,31], reason:'정기 점검 비교 예시' },
  { id:'DEMO-G-04', zone:'Gadong', name:'점검지 G-04', at:[4.9204,114.9251], trend:[42,45,44,50,52,55,58], reason:'변화 추이 확인 흐름 예시' },
  { id:'DEMO-G-05', zone:'Gadong', name:'점검지 G-05', at:[4.9072,114.9279], trend:[32,35,34,33,35,37,38], reason:'현장 확인 순서 예시' },
  { id:'DEMO-A-01', zone:'Lambak A', name:'점검지 A-01', at:[4.9935,114.9716], trend:[57,60,66,62,68,75,78], reason:'우선 점검 배정 흐름 예시' },
  { id:'DEMO-A-02', zone:'Lambak A', name:'점검지 A-02', at:[4.9824,114.9798], trend:[49,54,58,62,61,69,72], reason:'반복 변동 검토 흐름 예시' },
  { id:'DEMO-A-03', zone:'Lambak A', name:'점검지 A-03', at:[4.9761,114.9667], trend:[53,56,55,59,63,61,66], reason:'센서 비교 절차 예시' },
  { id:'DEMO-A-04', zone:'Lambak A', name:'점검지 A-04', at:[5.0008,114.9842], trend:[64,66,70,76,74,80,84], reason:'집중 점검 검토 흐름 예시' },
  { id:'DEMO-A-05', zone:'Lambak A', name:'점검지 A-05', at:[4.9707,114.9601], trend:[46,48,52,51,56,58,61], reason:'관측 변화 재확인 예시' },
  { id:'DEMO-B-01', zone:'Lambak B', name:'점검지 B-01', at:[4.9601,114.9604], trend:[39,40,43,46,45,50,52], reason:'구역 비교 흐름 예시' },
  { id:'DEMO-B-02', zone:'Lambak B', name:'점검지 B-02', at:[4.9632,114.9558], trend:[42,45,43,49,48,53,55], reason:'변화 추이 검토 예시' },
  { id:'DEMO-B-03', zone:'Lambak B', name:'점검지 B-03', at:[4.9659,114.9631], trend:[34,36,39,38,42,45,47], reason:'현장 점검 비교 예시' },
  { id:'DEMO-B-04', zone:'Lambak B', name:'점검지 B-04', at:[4.9585,114.9572], trend:[46,49,53,51,57,60,64], reason:'우선순위 조정 흐름 예시' },
  { id:'DEMO-B-05', zone:'Lambak B', name:'점검지 B-05', at:[4.9647,114.9671], trend:[40,43,47,50,49,55,59], reason:'점검 결과 검토 예시' },
];
// The percentage view is an illustrative response contract, not model inference.
const v2AnalysisExampleProbabilities = [22,28,31,37,72,45,52,59,73,91,75,81,87,89,98];
v2AnalysisFixtures.forEach((point,index)=>{point.probability=v2AnalysisExampleProbabilities[index];});
const v2AnalysisEndAt='2026-10-01T14:00:00+08:00';
const v2AnalysisBands = [
  {id:'normal',label:'정상 범위',range:'0–20%',min:0,max:20,color:'#38b875'},
  {id:'low',label:'낮음',range:'20–40%',min:20,max:40,color:'#99c641'},
  {id:'attention',label:'관찰',range:'40–60%',min:40,max:60,color:'#e9c845'},
  {id:'high',label:'높음',range:'60–80%',min:60,max:80,color:'#f39245'},
  {id:'critical',label:'집중 점검',range:'80–100%',min:80,max:101,color:'#ee5c64'},
];
let v2AnalysisMap=null,v2AnalysisBounds=null,v2AnalysisRestoreView=null;
let waterAnalysisSource={metadata:{},leaks:[],assets:[]};
let waterAnalysisSourceError=false;
async function loadWaterAnalysisSource(){
  try{const response=await fetch('assets/water-analysis-source.json');if(!response.ok)throw Error('source');waterAnalysisSource=await response.json();}
  catch(error){waterAnalysisSourceError=true;console.warn('누수 분석 원천 상세를 불러오지 못했습니다.');}
}
function v2AnalysisInit(){
  if(!['전체',...v2AnalysisZones].includes(state.analysisZone))state.analysisZone='전체';
  if(typeof state.analysisDemo!=='boolean')state.analysisDemo=true;
  if(!['all',...v2AnalysisBands.map(b=>b.id)].includes(state.analysisRisk))state.analysisRisk='all';
  if(!['24h','6h'].includes(state.analysisPeriod))state.analysisPeriod='24h';
  if(!Number.isInteger(state.analysisTick)||state.analysisTick<0||state.analysisTick>96)state.analysisTick=96;
  state.analysisLayers??={zones:true,pipes:true,history:true,risk:true};
}
function v2AnalysisTimes(){return Array.from({length:97},(_,i)=>new Date(Date.parse(v2AnalysisEndAt)-(96-i)*900000).toISOString());}
function v2AnalysisTime(value,full=false){return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Brunei',...(full?{year:'numeric',month:'2-digit',day:'2-digit'}:{}),hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));}
const v2AnalysisSeriesCache=new WeakMap();
function v2AnalysisProbabilitySeries(point){
  if(v2AnalysisSeriesCache.has(point))return v2AnalysisSeriesCache.get(point);
  const index=v2AnalysisFixtures.indexOf(point),scale=point.probability/point.trend.at(-1);
  const series=v2AnalysisTimes().map((timestamp,i)=>{const segment=i/16,a=Math.floor(segment),b=Math.min(6,a+1),value=(point.trend[a]*(1-(segment-a))+point.trend[b]*(segment-a))*scale;return {timestamp,value:Math.round(Math.min(100,Math.max(0,value+(i===96?0:2*Math.sin(i*.28+index))))) };});
  v2AnalysisSeriesCache.set(point,series);return series;
}
function v2AnalysisScore(point){return v2AnalysisProbabilitySeries(point)[state.analysisTick??96].value;}
function v2AnalysisObservationSeries(point){
  const index=v2AnalysisFixtures.indexOf(point),zoneIndex=v2AnalysisZones.indexOf(point.zone);
  return v2AnalysisTimes().map((timestamp,i)=>({timestamp,flow:Number((38+zoneIndex*15+index%5*4+6*Math.sin(i*.12+index)).toFixed(1)),pressure:Number((3.6-zoneIndex*.25-index%5*.07+.12*Math.cos(i*.15+index)).toFixed(2)),cp:null}));
}
function v2AnalysisBand(value){return Number.isFinite(value)?v2AnalysisBands.find(b=>value>=b.min&&value<b.max):null;}
function v2AnalysisScope(){
  v2AnalysisInit();const zoneNames=state.analysisZone==='전체'?[...v2AnalysisZones]:[state.analysisZone],band=v2AnalysisBands.find(b=>b.id===state.analysisRisk);
  const points=state.analysisDemo?v2AnalysisFixtures.filter(p=>zoneNames.includes(p.zone)&&(!band||(v2AnalysisScore(p)>=band.min&&v2AnalysisScore(p)<band.max))):[];
  const fromIndex=Math.max(0,state.analysisTick-(state.analysisPeriod==='6h'?24:96));
  const dates=v2AnalysisTimes().slice(fromIndex,state.analysisTick+1);
  const summaries=zoneNames.map(zone=>{
    const selected=points.filter(p=>p.zone===zone),source=gis.features.filter(f=>f.properties.zone===zone);
    return {zone,points:selected,average:selected.length?Math.round(selected.reduce((n,p)=>n+v2AnalysisScore(p),0)/selected.length):null,
      maximum:selected.length?Math.max(...selected.map(v2AnalysisScore)):null,
      high:selected.filter(p=>v2AnalysisScore(p)>=60).length,critical:selected.filter(p=>v2AnalysisScore(p)>=80).length,
      trend:selected.length?dates.map((_,i)=>Math.round(selected.reduce((n,p)=>n+v2AnalysisProbabilitySeries(p)[i+fromIndex].value,0)/selected.length)):[],
      pipeCount:source.filter(f=>['pipe','connection'].includes(f.properties.kind)).length,leakCount:source.filter(f=>f.properties.kind==='leak').length};
  });
  return {zoneNames,zones:zoneNames,points,summaries,dates,source:gis.features.filter(f=>zoneNames.includes(f.properties.zone)),scopeLabel:state.analysisZone==='전체'?'전체 3개 급수구역':state.analysisZone,bandLabel:band?.label||'전체 구간',periodLabel:state.analysisPeriod==='6h'?'6시간':'24시간',timestamp:v2AnalysisTimes()[state.analysisTick]};
}
function v2AnalysisGauge(summary){
  const value=summary.average,band=v2AnalysisBand(value),color=band?.color||'#8194a6',selected=state.analysisZone===summary.zone;
  return `<button type="button" class="va-gauge-card ${selected?'is-selected':''}" data-action="v2-analysis-zone:${esc(summary.zone)}" aria-pressed="${selected}">
    <div class="va-gauge-heading"><strong>${esc(summary.zone)}</strong><span class="va-zone-action">${icon('chevron')}</span></div><span class="va-card-caption">선택 지점의 평균 누수 가능성</span>
    <svg class="va-gauge" viewBox="0 0 180 111" role="img" aria-label="${esc(summary.zone)} ${value===null?'분석 대기':'예시 '+value+'%'}">
    <path d="M20 91 A70 70 0 0 1 160 91" pathLength="100" fill="none" stroke="#edf1f5" stroke-width="12" stroke-linecap="round"/>
    ${value===null?'':`<path d="M20 91 A70 70 0 0 1 160 91" pathLength="100" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${value} 100"/>`}
    <text x="90" y="77" class="va-gauge-value" fill="${color}" text-anchor="middle">${value===null?'—':value+'%'}</text><text x="90" y="97" class="va-gauge-unit" text-anchor="middle">${value===null?'분석 미확보':'예시 누수 가능성'}</text><text x="15" y="110" class="va-gauge-end">0</text><text x="165" y="110" text-anchor="end" class="va-gauge-end">100</text></svg>
    <div class="va-gauge-meta"><span class="va-band-chip" style="--va-band:${color}">${band?.label||(state.analysisDemo?'대상 없음':'분석 대기')}</span><small>${summary.points.length}개 지점</small></div></button>`;
}
function v2AnalysisSparkline(summary,dates){
  if(!summary.trend.length)return `<div class="va-trend-empty">${icon('chart')}<span>${state.analysisDemo?'선택 조건의 지점 없음':'분석 추이 미확보'}</span></div>`;
  const width=220,height=86,x=i=>22+i*190/Math.max(1,dates.length-1),y=value=>68-value*.58,color=v2AnalysisBand(summary.average)?.color||'#8299af';
  const path=summary.trend.map((value,i)=>`${i?'L':'M'}${x(i)},${y(value)}`).join(' ');
  return `<svg class="va-sparkline" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(summary.zone)} ${dates.length}개 시점의 누수 가능성 추이">
   ${[0,50,100].map(v=>`<line x1="22" x2="212" y1="${y(v)}" y2="${y(v)}" stroke="#e8edf3" stroke-dasharray="3 4"/><text x="17" y="${y(v)+3}" text-anchor="end" fill="currentColor" font-size="7">${v}</text>`).join('')}
   <path d="${path} L${x(dates.length-1)},70 L22,70 Z" fill="${color}" opacity=".10"/><path d="${path}" fill="none" stroke="${color}" stroke-width="1.8"/>
   <circle cx="${x(dates.length-1)}" cy="${y(summary.trend.at(-1))}" r="3" fill="${color}"><title>${v2AnalysisTime(dates.at(-1),true)} · ${summary.trend.at(-1)}%</title></circle></svg><div class="va-trend-axis"><span>${v2AnalysisTime(dates[0])}</span><span>${v2AnalysisTime(dates.at(-1))} BNT</span></div>`;
}
function v2AnalysisHeader(name,suffix=''){return `<div class="va-panel-heading"><h2>${name}</h2>${suffix}</div>`;}
function v2AnalysisLegend(){return `<details class="va-layer-legend" ${innerWidth>760?'open':''}><summary>레이어·범례</summary><div>${[['zones','급수구역','#a9bfce'],['pipes','관로·연결관','#5d8cb7'],['history','누수 이력','#ffb46e'],['risk','누수 가능성','#ee5c64']].map(([id,label,color])=>`<label><input id="v2-analysis-layer-${id}" type="checkbox" ${state.analysisLayers[id]?'checked':''} ${id==='risk'&&!state.analysisDemo?'disabled':''}><i style="background:${color}"></i>${label}</label>`).join('')}<div class="va-risk-scale">${v2AnalysisBands.map(b=>`<span style="background:${b.color}" title="${b.range}"></span>`).join('')}</div><small>0 · 20 · 40 · 60 · 80 · 100%</small></div></details>`;}
function waterAnalysisV2(){
 const scope=v2AnalysisScope(),sorted=[...scope.points].sort((a,b)=>v2AnalysisScore(b)-v2AnalysisScore(a)||a.id.localeCompare(b.id)).slice(0,5),actualLeaks=scope.source.filter(f=>f.properties.kind==='leak').length,actualPipes=scope.source.filter(f=>['pipe','connection'].includes(f.properties.kind)).length;
 return `<div class="va-root va-leak-analysis">
  <div class="va-intro"><div class="va-intro-copy">${icon('chart')}<div><strong>유량 · 압력 · CP 기반 누수 위험 분석</strong><p>${state.analysisDemo?'예시 데이터 · 분석 결과와 관측정보를 연결한 화면입니다.':'제공 GIS와 누수 이력을 조회합니다. 관측·분석 결과는 연결 대기입니다.'}</p></div></div><div class="va-mode" aria-label="분석 데이터 모드"><button data-action="v2-analysis-mode-demo" class="${state.analysisDemo?'active':''}" aria-pressed="${state.analysisDemo}">예시 데이터</button><button data-action="v2-analysis-mode-actual" class="${!state.analysisDemo?'active':''}" aria-pressed="${!state.analysisDemo}">실제 자료</button></div></div>
  <div class="va-analysis-toolbar"><div class="va-analysis-clock">${icon('calendar')}<span>분석 시각<strong>${state.analysisDemo?v2AnalysisTime(scope.timestamp,true)+' BNT':'분석 결과 미확보'}</strong></span><span class="va-interval">15분 간격</span></div><div class="va-detail-links">${button('유량·압력·CP','v2-analysis-observations','small','chart')}${button('누수 이력 '+actualLeaks+'건','v2-analysis-history','small','list')}${button('관망·센서','v2-analysis-network','small','layers')}${button('학습 라벨','v2-analysis-labels','small','database')}</div></div>
  <div class="va-grid">
   <aside class="va-panel va-summary">${v2AnalysisHeader('구역별 누수 가능성',badge(state.analysisDemo?'예시 데이터':'분석 대기',state.analysisDemo?'amber':'gray'))}<div class="va-gauge-list">${scope.summaries.map(v2AnalysisGauge).join('')}</div><div class="va-summary-foot"><strong>${esc(scope.scopeLabel)}</strong><span>${esc(scope.bandLabel)} · ${scope.points.length}개 지점</span></div></aside>
   <section class="va-panel va-map-panel">${v2AnalysisHeader('누수 위험 지도',button('선택 범위','v2-analysis-fit','small ghost','expand'))}
    <div class="va-filters"><label>급수구역<select id="v2-analysis-zone" aria-label="분석 급수구역">${['전체',...v2AnalysisZones].map(z=>`<option value="${esc(z)}" ${state.analysisZone===z?'selected':''}>${esc(z)}</option>`).join('')}</select></label><label>누수 가능성<select id="v2-analysis-risk" aria-label="누수 가능성 구간" ${state.analysisDemo?'':'disabled'}><option value="all">전체 구간</option>${v2AnalysisBands.map(b=>`<option value="${b.id}" ${state.analysisRisk===b.id?'selected':''}>${b.label} · ${b.range}</option>`).join('')}</select></label><label>추이 기간<select id="v2-analysis-period" aria-label="추이 기간" ${state.analysisDemo?'':'disabled'}><option value="24h" ${state.analysisPeriod==='24h'?'selected':''}>24시간</option><option value="6h" ${state.analysisPeriod==='6h'?'selected':''}>6시간</option></select></label><button class="va-reset" data-action="v2-analysis-reset" aria-label="분석 필터 초기화">${icon('reset')}</button></div>
    <div class="va-map-meta"><span>${icon('layers')}관로·연결관 <b>${fmt(actualPipes)}</b>개 · 누수 이력 <b>${actualLeaks}</b>건</span><span>제공 GIS 좌표</span></div>
    <div class="va-map-wrap"><div id="v2-analysis-map" aria-label="급수구역별 누수 가능성과 원천 GIS 지도"></div><div class="va-map-stamp">${badge('제공 GIS','teal')}<span>${state.analysisDemo?'위험 분포 · 예시 데이터':'원천 위치·이력'}</span></div>${v2AnalysisLegend()}</div>
    <div class="va-time-strip"><label for="v2-analysis-tick">분석 시점</label><input type="range" id="v2-analysis-tick" min="0" max="96" step="1" value="${state.analysisTick}" ${state.analysisDemo?'':'disabled'} aria-label="15분 단위 분석 시점"><span>${state.analysisDemo?v2AnalysisTime(scope.timestamp):'—'} BNT</span></div>
   </section>
   <aside class="va-panel va-trends">${v2AnalysisHeader('누수 가능성 추이',`<span class="va-period-chip">${scope.periodLabel}</span>`)}<div class="va-trend-list">${scope.summaries.map(summary=>`<div class="va-trend-card"><div class="va-trend-heading"><strong>${esc(summary.zone)}</strong><b style="color:${v2AnalysisBand(summary.average)?.color||'#99aabd'}">${summary.average===null?'—':summary.average+'<small>%</small>'}</b></div><p>선택 ${summary.points.length}개 지점 평균 · 15분 간격</p>${v2AnalysisSparkline(summary,scope.dates)}</div>`).join('')}</div><div class="va-band-legend"><h3>누수 가능성 구간</h3>${v2AnalysisBands.map(b=>`<span><i style="background:${b.color}"></i>${b.label}<small>${b.range}</small></span>`).join('')}</div></aside>
  </div>
  <div class="va-bottom-grid"><section class="va-panel">${v2AnalysisHeader('구역별 통계',`<span class="va-caption">선택 시점 · ${esc(scope.bandLabel)}</span>`)}<div class="va-table-wrap"><table><thead><tr><th>급수구역</th><th>평균(%)</th><th>최고(%)</th><th>높음 ≥60%</th><th>집중 ≥80%</th><th>원천 이력</th></tr></thead><tbody>${scope.summaries.map(summary=>`<tr><td><button class="va-table-link" data-action="v2-analysis-zone:${esc(summary.zone)}">${esc(summary.zone)}</button></td><td>${summary.average??'—'}</td><td>${summary.maximum??'—'}</td><td>${state.analysisDemo?summary.high+'곳':'—'}</td><td>${state.analysisDemo?summary.critical+'곳':'—'}</td><td>${summary.leakCount}건</td></tr>`).join('')}</tbody></table></div><p class="va-table-foot">높음 집계에 집중 점검 지점을 포함합니다. 원천 누수 이력은 제공 당시 기록입니다.</p></section>
   <section class="va-panel">${v2AnalysisHeader('상위 점검 위치',badge(state.analysisDemo?'예시 · 상위 5곳':'분석 대기',state.analysisDemo?'amber':'gray'))}${sorted.length?`<div class="va-top-list">${sorted.map((point,i)=>`<button class="va-top-row" data-action="v2-analysis-point:${point.id}"><span class="va-rank ${i===0?'first':''}">${i+1}</span><span class="va-top-name"><strong>${esc(point.name)}</strong><small>${esc(point.zone)} · ${v2AnalysisTime(scope.timestamp)} BNT</small></span><span class="va-top-score" style="color:${v2AnalysisBand(v2AnalysisScore(point)).color}">${v2AnalysisScore(point)}<small>%</small></span>${icon('chevron')}</button>`).join('')}</div>`:'<div class="va-top-empty">'+icon('pin')+'<strong>조회할 분석 결과가 없습니다</strong><p>관측자료와 검증된 분석 결과를 연결하면 표시합니다.</p></div>'}</section></div>
   <div class="va-footer"><span>급수구역 3개 · 공식 DMA 계량 경계 확인 전</span><button data-action="v2-analysis-method">${icon('info')}분석 기준·자료 안내</button></div>
 </div>`;
}
function v2AnalysisActualPopup(feature){
 const p=feature.properties,block=document.createElement('div');block.className='va-map-popup';const heading=document.createElement('strong');heading.textContent=p.name;const text=document.createElement('p');text.textContent=`${p.zone} · 제공 GIS\n${p.kind==='leak'?'원천 상태: '+(p.repairStatus||'미확인'):'관로 제원·연결 정보'}`;const link=document.createElement('button');link.type='button';link.className='btn small';link.textContent=p.kind==='leak'?'누수 이력 상세':'관망 상세';link.addEventListener('click',()=>leakAnalysisOpenDetails({zone:p.zone,tab:p.kind==='leak'?'history':'network'}));block.append(heading,text,link);return block;
}
function mountAnalysisV2(){
 const container=document.getElementById('v2-analysis-map');if(!container||typeof L==='undefined'||v2AnalysisMap?.getContainer()===container)return;
 const scope=v2AnalysisScope(),map=L.map(container,{zoomControl:false,preferCanvas:true}).setView([4.952,114.95],12);v2AnalysisMap=map;maps.push(map);L.control.zoom({position:'topright'}).addTo(map);L.control.scale({position:'bottomleft',imperial:false,maxWidth:100}).addTo(map);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
 const geo=features=>({type:'FeatureCollection',features}),zones=scope.source.filter(f=>f.properties.kind==='zone');
 const boundaries=L.geoJSON(geo(zones),{style:{color:'#a9bfce',weight:1.7,fillColor:'#7caddf',fillOpacity:.05},onEachFeature:(f,layer)=>{
  const summary=scope.summaries.find(row=>row.zone===f.properties.zone),value=summary?.average,color=v2AnalysisBand(value)?.color||'#d4e0e9';
  layer.bindTooltip(`<strong>${esc(f.properties.zone)}</strong>${state.analysisDemo&&state.analysisLayers.risk?`<b style="color:${color}">${value===null?'—':value+'%'}</b>`:''}`,{permanent:true,direction:'center',className:'va-zone-label'});layer.on('click',()=>{state.analysisZone=f.properties.zone;render();});
 }});
 const pipes=L.geoJSON(geo(scope.source.filter(f=>['pipe','connection'].includes(f.properties.kind))),{style:f=>({color:f.properties.kind==='connection'?'#91bad1':'#5d8cb7',weight:f.properties.kind==='connection'?1:1.6,opacity:.80}),onEachFeature:(f,layer)=>layer.bindPopup(v2AnalysisActualPopup(f))});
 const leaks=L.geoJSON(geo(scope.source.filter(f=>f.properties.kind==='leak')),{pointToLayer:(_,latlng)=>L.circleMarker(latlng,{radius:5.5,color:'#ffb46e',weight:1.8,fillColor:'#704c24',fillOpacity:1}),onEachFeature:(f,layer)=>layer.bindPopup(v2AnalysisActualPopup(f))});
 const risk=L.layerGroup();if(state.analysisDemo){
 L.geoJSON(geo(zones),{interactive:false,style:f=>{const average=scope.summaries.find(row=>row.zone===f.properties.zone)?.average;return {color:v2AnalysisBand(average)?.color||'#8493a3',weight:1,fillColor:v2AnalysisBand(average)?.color||'#8493a3',fillOpacity:average===null?0:.18};}}).addTo(risk);
 scope.points.forEach(point=>{const band=v2AnalysisBand(v2AnalysisScore(point));L.marker(point.at,{icon:L.divIcon({className:'va-demo-marker-wrap',html:`<span class="va-demo-marker" style="--va-point:${band.color}"><b>${v2AnalysisScore(point)}</b></span>`,iconSize:[32,32],iconAnchor:[16,16]}),title:`${point.name} · 예시 ${v2AnalysisScore(point)}%`,keyboard:true}).bindTooltip(`${esc(point.name)} · ${v2AnalysisScore(point)}% · 예시 데이터`,{direction:'top',offset:[0,-13]}).on('click',()=>v2AnalysisPointDetail(point.id)).addTo(risk);});}
 map._analysisLayers={zones:boundaries,pipes,history:leaks,risk};for(const [id,layer] of Object.entries(map._analysisLayers))if(state.analysisLayers[id])layer.addTo(map);
 const legend=document.querySelector('.va-layer-legend');if(legend){L.DomEvent.disableClickPropagation(legend);L.DomEvent.disableScrollPropagation(legend);}
 const bounds=L.featureGroup([boundaries,pipes,leaks]).getBounds();v2AnalysisBounds=bounds.isValid()?bounds:L.latLngBounds([4.9007,114.9056],[5.0076,114.9990]);const restore=v2AnalysisRestoreView;v2AnalysisRestoreView=null;
 requestAnimationFrame(()=>{if(v2AnalysisMap!==map||document.getElementById('v2-analysis-map')!==container)return;map.invalidateSize({animate:false});if(restore)map.setView(restore.center,restore.zoom,{animate:false});else map.fitBounds(v2AnalysisBounds,{padding:[24,30],animate:false,maxZoom:15});});
}
function v2AnalysisPointDetail(id){const point=v2AnalysisScope().points.find(p=>p.id===id);if(point)leakAnalysisOpenDetails({zone:point.zone,pointId:point.id,tab:'observations'});}
function handleAnalysisV2(action){
 if(!action?.startsWith('v2-analysis-'))return false;v2AnalysisInit();
 if(action.startsWith('v2-analysis-zone:')){const zone=action.slice('v2-analysis-zone:'.length);if(v2AnalysisZones.includes(zone)){state.analysisZone=state.analysisZone===zone?'전체':zone;render();}}
 else if(action.startsWith('v2-analysis-point:'))v2AnalysisPointDetail(action.slice('v2-analysis-point:'.length));
 else if(action==='v2-analysis-mode-demo'||action==='v2-analysis-mode-actual'){state.analysisDemo=action==='v2-analysis-mode-demo';if(!state.analysisDemo)state.analysisRisk='all';render();}
 else if(action==='v2-analysis-reset'){state.analysisZone='전체';state.analysisRisk='all';state.analysisPeriod='24h';state.analysisTick=96;render();}
 else if(action==='v2-analysis-fit'){if(v2AnalysisMap&&v2AnalysisBounds)v2AnalysisMap.fitBounds(v2AnalysisBounds,{padding:[24,30],animate:false,maxZoom:15});}
 else if(['observations','history','network','labels'].some(tab=>action==='v2-analysis-'+tab))leakAnalysisOpenDetails({zone:state.route==='data'?'전체':state.analysisZone,tab:action.slice('v2-analysis-'.length)});
 else if(action==='v2-analysis-method')modal('누수 분석 기준·자료 안내',`<div class="dataset-card"><strong>분석 기준</strong><p>유량·압력·CP를 같은 15분 시각에 연결하고, 누수 탐지·수리 이력과 검토된 학습 라벨, 관망과 센서 위치를 함께 사용하도록 구성합니다. CP 정의와 단위는 확인 전입니다.</p></div><div class="dataset-card"><strong>현재 표시값</strong><p>누수 가능성 %와 관측 추이는 참고 화면을 구현한 예시 데이터입니다. 현재 AI 모델 실행 결과는 연결되지 않았습니다. 실제 자료 모드에서는 확인된 GIS·누수 이력만 표시하고 분석값은 미확보로 표시합니다.</p></div><div class="dataset-card"><strong>운영 분석 결과의 계약</strong><p>기준시각·예측 대상·예측 시간 범위·모델 판본·자료 품질을 결과에 함께 연결합니다. 이상탐지 점수와 보정된 누수 확률은 다른 지표로 구분하며, 확률이 검증된 모델에만 %를 사용합니다.</p></div><div class="dataset-card"><strong>집계 기준</strong><p>게이지·지도·추이·통계·상위 목록은 같은 구역·가능성 구간·선택 시점을 사용합니다. 구역 평균은 선택 지점의 산술평균이며 구역 내 누수 발생 확률과는 다릅니다. ≥60% 집계는 ≥80% 지점을 포함합니다.</p></div>`,button('닫기','close-modal'));
 else return false;return true;
}
function changeAnalysisV2(el){
 if(!el?.id?.startsWith('v2-analysis-'))return false;v2AnalysisInit();
 if(el.id.startsWith('v2-analysis-layer-')){const key=el.id.slice('v2-analysis-layer-'.length);if(!Object.hasOwn(state.analysisLayers,key))return false;state.analysisLayers[key]=el.checked;if(v2AnalysisMap)v2AnalysisRestoreView={center:v2AnalysisMap.getCenter(),zoom:v2AnalysisMap.getZoom()};}
 else if(el.id==='v2-analysis-zone')state.analysisZone=el.value;
 else if(el.id==='v2-analysis-risk')state.analysisRisk=el.value;
 else if(el.id==='v2-analysis-period')state.analysisPeriod=el.value;
 else if(el.id==='v2-analysis-tick')state.analysisTick=Number(el.value);
 else return false;render();return true;
}
