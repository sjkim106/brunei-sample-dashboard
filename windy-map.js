/* One persistent Windy Leaflet map, isolated from the facility map's Leaflet version. */
window.WindyGIS = (() => {
  let surface, frame, overlays, host, proxy, current, connected=false, initialised=false;
  let weather={overlay:'wind',particles:'on',timestamp:null,rendered:false};
  let mapMode='weather';
  let frameRequest=0, revision=0, lastStatus='Windy 기상 지도를 연결하고 있습니다.';
  const source='brunei-windy-map';
  const timeLabel=value=>Number.isFinite(value)?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Brunei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value))+' BNT':'예보 시각 확인 중';
  function post(type,payload={}){if(frame)frame.contentWindow.postMessage({source,type,...payload},location.origin);}
  function status(message,error=false){
    lastStatus=message;
    const el=surface?.querySelector('.windy-connection-status');
    if(el){el.textContent=message;el.classList.toggle('is-error',error);}
  }
  function position(){
    frameRequest=0;if(!host?.isConnected||!surface)return;
    const r=host.getBoundingClientRect();
    surface.style.left=(r.left+scrollX)+'px';surface.style.top=(r.top+scrollY)+'px';
    surface.style.width=r.width+'px';surface.style.height=r.height+'px';
  }
  function queuePosition(){if(!frameRequest)frameRequest=requestAnimationFrame(position);}
  const observer=new ResizeObserver(queuePosition);
  function ensure(){
    if(surface)return;
    surface=document.createElement('div');surface.className='windy-map-surface';surface.hidden=true;
    frame=document.createElement('iframe');frame.className='windy-map-frame';frame.title='Windy 기상 지도와 브루나이 GIS 레이어';frame.src='windy-map-frame.html';frame.referrerPolicy='strict-origin-when-cross-origin';
    overlays=document.createElement('div');overlays.className='windy-local-overlays';
    surface.append(frame,overlays);document.body.append(surface);
    addEventListener('resize',queuePosition);addEventListener('scroll',queuePosition,{passive:true});
    // Resizing the application can move the GIS without changing its own size.
    observer.observe(document.getElementById('content'));
  }
  function controls(mode,options){
    state.gisLegendOpen??=innerWidth>760;
    const sourceControls=[...host.parentElement.querySelectorAll(':scope > .ops-map-overlay,:scope > .ops-heat-legend,:scope > .dh-map-overlay')];
    overlays.replaceChildren(...sourceControls);
    const legend=document.createElement('details');legend.className='gis-layer-legend windy-layer-legend';legend.open=state.gisLegendOpen;
    const history=mode==='history',prefix=history?'dh':'ops';
    const layerRows=[['boundaries','구 경계','showBoundaries'],['mukims','무킴 경계','showMukims'],['points',history?'GIS 참조 위치':'이벤트 위치','showPoints'],['riverSensors','수위 센서','showRiverSensors'],...(!history?[['heat','밀집도','showHeat']]:[])];
    legend.innerHTML=`<summary>레이어·범례</summary><div class="gis-legend-body"><div class="gis-legend-grid">${layerRows.map(([key,label,option])=>`<label><input type="checkbox" data-gis-layer="${key}" ${options[option]!==false?'checked':''}><i class="gis-legend-key is-${key}" aria-hidden="true"></i><span>${label}</span></label>`).join('')}</div>${history?'<p class="gis-reference-note"><i class="gis-legend-key is-review" aria-hidden="true"></i>점선: 검토 후보 · 실제 피해 좌표 미확인</p>':`<div class="gis-density-scale" ${options.showHeat===false?'hidden':''}><i></i><span>낮음 · 활성 이벤트 상대 밀집도 · 높음</span></div>`}</div>`;
    const body=legend.querySelector('.gis-legend-body');
    legend.querySelectorAll('[data-gis-layer]').forEach(input=>input.addEventListener('change',()=>{
      const key=input.dataset.gisLayer,option=layerRows.find(row=>row[0]===key)[2];
      state[prefix+option[0].toUpperCase()+option.slice(1)]=input.checked;
      const layer=proxy?._dashboardLayers[key];if(layer)input.checked?proxy.addLayer(layer):proxy.removeLayer(layer);
      const scale=legend.querySelector('.gis-density-scale');if(scale)scale.hidden=!state.opsShowHeat;
    }));
    const region=overlays.querySelector('.ops-map-overlay,.dh-map-overlay');
    legend.addEventListener('toggle',()=>{
      state.gisLegendOpen=legend.open;
      if(legend.open&&surface.clientWidth<470&&region)region.open=false;
    });
    region?.addEventListener('toggle',()=>{if(region.open&&surface.clientWidth<470)legend.open=false;});
    L.DomEvent.disableClickPropagation(legend);L.DomEvent.disableScrollPropagation(legend);
    overlays.append(legend);
    const toolbar=document.createElement('div');toolbar.className='windy-weather-toolbar';
    toolbar.innerHTML=`<strong>Windy 기상 <small>GFS</small></strong><label>기상 레이어<select aria-label="Windy 기상 레이어"><option value="wind">바람</option><option value="temp">기온</option><option value="pressure">기압</option></select></label><label class="windy-particle-toggle"><input type="checkbox" aria-label="바람 흐름 표시">바람 흐름</label><span class="windy-forecast-time"></span><button type="button" class="windy-retry">연결 다시 시도</button>`;
    toolbar.querySelector('select').value=weather.overlay;
    toolbar.querySelector('select').addEventListener('change',e=>{weather.overlay=e.target.value;weather.rendered=false;post('weather',{overlay:weather.overlay});syncControls();});
    toolbar.querySelector('input').checked=weather.particles==='on';
    toolbar.querySelector('input').addEventListener('change',e=>{weather.particles=e.target.checked?'on':'off';post('weather',{particles:weather.particles});});
    toolbar.querySelector('button').addEventListener('click',()=>{connected=false;initialised=false;weather.rendered=false;syncControls();frame.src='windy-map-frame.html';status('Windy 연결을 다시 시도합니다.');});
    body.append(toolbar);
    if(mode==='history'){
      const note=document.createElement('div');note.className='windy-history-note';note.textContent='현재·예보 기상입니다. 과거 재난 당시 날씨와 다릅니다.';body.append(note);
    }
    const connection=document.createElement('div');connection.className='windy-connection-status';connection.setAttribute('role','status');overlays.append(connection);
    status(lastStatus);syncControls();
  }
  function syncControls(){
    const select=surface?.querySelector('.windy-weather-toolbar select');if(select){select.value=weather.overlay;select.disabled=!initialised||mapMode==='detail';}
    const time=surface?.querySelector('.windy-forecast-time');if(time)time.textContent=mapMode==='detail'?'기상 지도에서 기상 레이어를 표시합니다.':timeLabel(weather.timestamp);
    surface?.classList.toggle('is-detail-mode',mapMode==='detail');
    const note=surface?.querySelector('.windy-history-note');if(note)note.hidden=mapMode==='detail';
    const input=surface?.querySelector('.windy-particle-toggle input');if(input){input.checked=weather.particles==='on';input.disabled=!initialised||mapMode==='detail';}
  }
  function sendData(){
    if(!connected||!current)return;
    const {mode,options}=current;
    const data=Object.fromEntries(Object.entries(options).filter(([,value])=>typeof value!=='function'));
    // Send only the fields needed by the GIS, never SOP evidence or account data.
    if(data.rows)data.rows=data.rows.map(({id,title,domain,status,historical,coords})=>({id,title,domain,status,historical,coords}));
    if(data.event)data.event={id:data.event.id,locations:data.event.locations?.map(l=>({id:l.id}))||[]};
    const width=overlays.querySelector('.ops-map-overlay,.dh-map-overlay')?.getBoundingClientRect().width||0;
    post('data',{revision:current.revision,mode,data,districts:ndmcDistricts,mukims:adminMukims,controlWidth:width});
  }
  function mount(mode,options){
    const prefix=mode==='history'?'dh':'ops';
    options={...options,showRiverSensors:options.showRiverSensors??state[prefix+'ShowRiverSensors']??true};
    ensure();observer.disconnect();observer.observe(document.getElementById('content'));
    host=document.getElementById(mode==='history'?'disaster-history-map':'ops-map');host.classList.add('windy-gis-host');
    observer.observe(host);surface.hidden=false;current={mode,options,revision:++revision};
    controls(mode,options);position();
    const layers=Object.fromEntries(['heat','boundaries','mukims','points','riverSensors'].map(key=>[key,{key}]));
    const thisHost=host;
    proxy={isWindy:true,getContainer:()=>thisHost,stop(){},eachLayer(){},remove(){surface.hidden=true;observer.unobserve(thisHost);},_fit(){post('fit');},_dashboardLayers:layers,
      addLayer(layer){post('layer',{key:layer.key,enabled:true});current.options[{heat:'showHeat',boundaries:'showBoundaries',mukims:'showMukims',points:'showPoints',riverSensors:'showRiverSensors'}[layer.key]]=true;},
      removeLayer(layer){post('layer',{key:layer.key,enabled:false});current.options[{heat:'showHeat',boundaries:'showBoundaries',mukims:'showMukims',points:'showPoints',riverSensors:'showRiverSensors'}[layer.key]]=false;}
    };
    maps.push(proxy);if(connected)sendData();return proxy;
  }
  addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.source!==source)return;
    const message=e.data;
    if(message.type==='boot'){connected=true;mapMode='weather';syncControls();sendData();}
    if(message.type==='mapMode'){mapMode=message.mapMode;syncControls();status(mapMode==='detail'?'상세 지도 · 최대 확대 '+message.maxZoom+'단계':'Windy GFS · '+(weather.rendered?timeLabel(weather.timestamp):'기상 자료 불러오는 중'));}
    if(message.type==='ready'){initialised=true;Object.assign(weather,message.weather);syncControls();status('Windy GFS · 기상 자료 불러오는 중');}
    if(message.type==='weather'){Object.assign(weather,message.weather);syncControls();if(mapMode==='weather')status('Windy GFS · '+(weather.rendered?timeLabel(weather.timestamp):'기상 자료 불러오는 중')); }
    if(message.type==='status')status(message.message,message.error);
    if(message.type==='layers'&&current?.revision===message.revision){proxy._dashboardStats=message.dashboardStats;proxy._historyStats=message.historyStats;}
    if(message.type==='select'&&current?.revision===message.revision){const callback={district:'onSelectDistrict',mukim:'onSelectMukim',event:'onSelectEvent',location:'onSelectLocation'}[message.kind];current.options[callback]?.(message.id);}
  });
  return {mount,dispose(){observer.disconnect();cancelAnimationFrame(frameRequest);surface?.remove();surface=null;frame=null;},supported:()=>['overview','disaster','disaster-history'].includes(state.route),get status(){return {connected,initialised,weather:{...weather},revision:current?.revision,mode:current?.mode,mapMode};}};
})();
