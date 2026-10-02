'use strict';
let windyAPI=null, pending=null, ndmcDistricts=null, adminMukims={features:[]}, lastScope=null, renderedRevision=0;
let detailMap=null, mapMode='weather';
const source='brunei-windy-map', weatherLayers=['wind','temp','pressure'];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function adminMukimsForDistrict(d='전체'){return adminMukims.features.filter(f=>d==='전체'||f.properties.district_id===d).sort((a,b)=>a.properties.name_en.localeCompare(b.properties.name_en));}
function activeGISMap(){return mapMode==='detail'?detailMap:windyAPI?.map;}
function createMapV2(){return activeGISMap();}
function send(type,payload={}){parent.postMessage({source,type,...payload},location.origin);}
function weatherState(rendered){return {overlay:windyAPI.store.get('overlay'),particles:windyAPI.store.get('particlesAnim'),timestamp:windyAPI.store.get('timestamp'),...(rendered!==undefined?{rendered}:{})};}
function removeGIS(map=activeGISMap()){
  if(!map)return;
  map._bruneiLayerCleanup?.();
  for(const key of ['_dashboardLayers','_historyLayers']){
    for(const layer of Object.values(map[key]||{})){if(layer instanceof L.Layer&&map.hasLayer(layer))map.removeLayer(layer);}
    map[key]=null;
  }
  if(map._riverSensorLayer){map.removeLayer(map._riverSensorLayer);map._riverSensorLayer=null;}
}
function reportMapMode(){
  const map=activeGISMap();
  send('mapMode',{mapMode,zoom:map?.getZoom(),maxZoom:map?.getMaxZoom(),weatherAvailable:mapMode==='weather'});
}
// Windy's weather map retains its supported zoom range. Facility inspection uses
// a separate OSM map, so deeper GIS zoom never implies finer weather data.
function setMapMode(nextMode){
  if(nextMode===mapMode||!['weather','detail'].includes(nextMode)||nextMode==='weather'&&!windyAPI)return;
  const previous=activeGISMap(),center=previous?.getCenter()||L.latLng(4.68,114.75),zoom=previous?.getZoom()||8;
  removeGIS(previous);mapMode=nextMode;
  document.body.classList.toggle('is-detail-map',mapMode==='detail');
  document.getElementById('windy').hidden=mapMode==='detail';
  document.getElementById('detail-map').hidden=mapMode!=='detail';
  if(mapMode==='detail'&&!detailMap){
    detailMap=L.map('detail-map',{zoomControl:false,minZoom:3,maxZoom:19,scrollWheelZoom:true});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(detailMap);
    L.control.zoom({position:'topright',zoomInTitle:'확대',zoomOutTitle:'축소'}).addTo(detailMap);
  }
  const map=activeGISMap();
  map.invalidateSize({pan:false});
  map.setView(center,mapMode==='detail'?Math.min(19,Math.max(16,zoom)):Math.min(zoom,map.getMaxZoom()),{animate:false});
  const button=document.getElementById('gis-map-mode');
  button.textContent=mapMode==='detail'?'기상 지도':'상세 지도';
  button.setAttribute('aria-label',mapMode==='detail'?'Windy 기상 지도로 전환':'19단계까지 확대하는 상세 지도로 전환');
  document.getElementById('gis-detail-note').hidden=mapMode!=='detail';
  drawGIS(true);reportMapMode();
}
document.getElementById('gis-map-mode').addEventListener('click',()=>setMapMode(mapMode==='weather'?'detail':'weather'));
function drawGIS(forcePreserve=false){
  const map=activeGISMap();
  if(!map||!pending)return;
  const {data,mode,revision,districts,mukims,controlWidth}=pending;
  const scope=JSON.stringify([mode,data.selectedDistrict,data.selectedMukim,mode==='history'?data.event?.id:null,data.selectedLocationId,data.focusEvent?data.selectedId:null]);
  const preserveView=forcePreserve||scope===lastScope;lastScope=scope;
  removeGIS();ndmcDistricts=districts;adminMukims=mukims;map._bruneiControlWidth=controlWidth;
  map.invalidateSize({pan:false});
  const select=kind=>id=>send('select',{kind,id,revision:renderedRevision});
  const options={...data,preserveView,onSelectDistrict:select('district'),onSelectMukim:select('mukim'),onSelectEvent:select('event'),onSelectLocation:select('location')};
  if(mode==='history')mountDisasterHistoryMap(options);else mountDashboardMap(options);
  // Windy and every custom layer share this one map and its normal interactions.
  for(const [name,z] of [['dashboardHeat',450],['dashboardDistricts',510],['dashboardMukims',520],['dashboardAreaLabels',530],['dashboardEvents',650],['historyDistricts',510],['historyMukims',520],['historyAreaLabels',530],['historyReferences',650]]){
    const pane=map.getPane(name);if(pane)pane.style.zIndex=z;
  }
  map.getPane('tooltipPane').style.zIndex=710;map.getPane('popupPane').style.zIndex=720;
  if(typeof mountRiverSensorExamples==='function')mountRiverSensorExamples(map,{visible:data.showRiverSensors!==false});
  renderedRevision=revision;
  send('layers',{revision,dashboardStats:map._dashboardStats,historyStats:map._historyStats});
}
addEventListener('message',event=>{
  if(event.source!==parent||event.origin!==location.origin||event.data?.source!==source)return;
  const message=event.data;
  if(message.type==='data'){pending=message;drawGIS();}
  if(message.type==='layer'&&pending){
    const option={heat:'showHeat',boundaries:'showBoundaries',mukims:'showMukims',points:'showPoints',riverSensors:'showRiverSensors'}[message.key];
    if(option)pending.data[option]=message.enabled;
  }
  const map=activeGISMap();
  if(message.type==='fit')map?._fit?.();
  if(message.type==='layer'){
    const layer=message.key==='riverSensors'?map?._riverSensorLayer:map?._dashboardLayers?.[message.key]||map?._historyLayers?.[{boundaries:'districts',mukims:'mukims',points:'references'}[message.key]];
    if(layer){if(message.enabled)layer.addTo(map);else map.removeLayer(layer);}
  }
  if(message.type==='weather'&&windyAPI){
    if(weatherLayers.includes(message.overlay))windyAPI.store.set('overlay',message.overlay);
    if(['on','off'].includes(message.particles))windyAPI.store.set('particlesAnim',message.particles);
  }
});
const resizeObserver=new ResizeObserver(()=>activeGISMap()?.invalidateSize({pan:false}));resizeObserver.observe(document.body);
function fallbackToDetail(){
 setMapMode('detail');lastScope=null;drawGIS();
 document.getElementById('gis-map-mode').hidden=!windyAPI;
 send('ready');reportMapMode();
}
function loadWindyLibrary(){return new Promise((resolve,reject)=>{
 const script=document.createElement('script');script.src='https://api.windy.com/assets/map-forecast/libBoot.js';
 script.onload=resolve;script.onerror=()=>reject(Error('library'));document.head.append(script);
});}
send('boot');
(async()=>{
  let timeout;
  try{
    const runtime=await fetch('runtime-config.json',{cache:'no-store'}).then(response=>response.json());
    if(!runtime.windyConfigured){fallbackToDetail();return;}
    timeout=setTimeout(fallbackToDetail,15000);
    const response=await fetch('windy.local.json',{cache:'no-store'});if(!response.ok)throw Error('config');
    const config=await response.json();if(!config.apiKey)throw Error('key');
    await loadWindyLibrary();if(typeof windyInit!=='function')throw Error('library');
    windyInit({key:config.apiKey,verbose:false,lat:4.68,lon:114.75,zoom:8,product:'gfs',overlay:'wind',level:'surface',timestamp:Date.now(),hourFormat:'24h'},api=>{
      clearTimeout(timeout);windyAPI=api;document.querySelector('.windy-load-message')?.remove();document.getElementById('gis-map-mode').hidden=false;
      api.store.set('favOverlays',[...weatherLayers]);api.store.set('hourFormat','24h');
      api.overlays.wind.setMetric('m/s');api.overlays.temp.setMetric('°C');api.overlays.pressure.setMetric('hPa');
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)api.store.set('particlesAnim','off');
      for(const key of ['overlay','timestamp','particlesAnim'])api.store.on(key,()=>{
        if(key==='overlay'&&!weatherLayers.includes(api.store.get('overlay'))){api.store.set('overlay','wind');return;}
        send('weather',{weather:weatherState(key==='particlesAnim'?undefined:false)});
      });
      api.broadcast.on('redrawFinished',()=>send('weather',{weather:weatherState(true)}));
      api.map.scrollWheelZoom.enable();send('ready',{weather:weatherState(false)});drawGIS();reportMapMode();
    });
  }catch(error){clearTimeout(timeout);fallbackToDetail();}
})();
