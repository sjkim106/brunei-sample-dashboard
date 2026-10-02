'use strict';
const WATER_ASSET_MIN_ZOOM={zone:0,pipe:12,connection:18,valve:18,hydrant:14,reservoir:12,leak:0};
// Display a connection icon halfway along its source line. The source GIS
// stays unchanged, and the icon never implies a surveyed valve or junction.
function waterConnectionDisplayV2(feature){
 const geometry=feature.geometry;
 const lines=geometry.type==='LineString'?[geometry.coordinates]:geometry.type==='MultiLineString'?geometry.coordinates:[];
 const segments=lines.flatMap(line=>line.slice(1).map((b,i)=>{const a=line[i];return {a,b,length:L.latLng(a[1],a[0]).distanceTo(L.latLng(b[1],b[0]))};}));
 if(!segments.length)return feature;
 let remaining=segments.reduce((sum,s)=>sum+s.length,0)/2;
 for(const {a,b,length} of segments){
  if(remaining<=length){
   const t=length?remaining/length:0;
   return {...feature,geometry:{type:'Point',coordinates:[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]}};
  }
  remaining-=length;
 }
 return feature;
}
const waterRegionCache=new WeakMap();
function waterAssetRegionV2(feature){
 if(waterRegionCache.has(feature))return waterRegionCache.get(feature);
 const points=adminGeometryInfo(feature.geometry).points,p=points[Math.floor(points.length/2)];
 const inside=f=>{const b=adminGeometryInfo(f.geometry).box;return p&&p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&adminPointInGeometry(p,f.geometry);};
 const matches=adminMukims.features.filter(inside),mukim=matches.length===1?matches[0]:null;
 const districts=mukim?[mukim.properties.district_id]:ndmcDistricts.features.filter(inside).map(f=>f.properties.district_id);
 const value={mukim:mukim?.properties.mukim_id||null,district:districts.length===1?districts[0]:null,point:p?[p[1],p[0]]:null};
 waterRegionCache.set(feature,value);return value;
}
function waterRegionalCountsV2(features,level){
 const groups=new Map();
 for(const feature of features){
  const kind=feature.properties.kind;if(['zone','leak'].includes(kind))continue;
  const region=waterAssetRegionV2(feature),id=(level==='district'?region.district:region.mukim)||'unknown';
  if(!groups.has(id))groups.set(id,{id,name:id==='unknown'?'소속 미확인':level==='district'?adminDistrictLabel(id):adminMukimLabel(id),counts:{},total:0,points:[]});
  const group=groups.get(id);group.counts[kind]=(group.counts[kind]||0)+1;group.total++;if(region.point)group.points.push(region.point);
 }
 return [...groups.values()].map(group=>({...group,center:group.points.length?[group.points.reduce((s,p)=>s+p[0],0)/group.points.length,group.points.reduce((s,p)=>s+p[1],0)/group.points.length]:null}));
}
function waterAlertIconV2({pulse=false,repaired=false,historical=false,selected=false}={}){
 return L.divIcon({className:'w2-alert-marker'+(pulse?' is-pulsing':'')+(repaired?' is-repaired':'')+(historical?' is-historical':'')+(selected?' is-selected':''),html:`<span class="w2-alert-ring"></span><span class="w2-alert-core">${repaired?'✓':'!'}</span>`,iconSize:[30,30],iconAnchor:[15,15]});
}
function mountWaterRegionSummariesV2(map,features){
 const group=L.layerGroup().addTo(map);map._waterRegionSummaries=group;
 const summaries={district:waterRegionalCountsV2(features,'district'),mukim:waterRegionalCountsV2(features,'mukim')};
 const markerCache={district:new Map(),mukim:new Map()};
 let currentLevel=null;
 const update=()=>{
  const zoom=map.getZoom(),level=zoom>=14?'detail':zoom<12?'district':'mukim';
  if(level!==currentLevel){group.clearLayers();currentLevel=level;}
  map._waterSummaryLevel=level;map._waterRegionCounts=level==='detail'?[]:summaries[level];
  if(level==='detail')return;
  const placed=[];
  const obstacles=[...(map._waterEventMarkers||[]),...(map._waterAssets?.getLayers()||[]).filter(layer=>layer.feature?.properties.kind==='leak')].filter(layer=>layer.getLatLng).map(layer=>map.latLngToContainerPoint(layer.getLatLng()));
  const control=document.getElementById('v2-water-admin-control'),mapRect=map.getContainer().getBoundingClientRect(),controlRect=control?.getBoundingClientRect();
  const avoidControl=controlRect?{left:controlRect.left-mapRect.left,top:controlRect.top-mapRect.top,right:controlRect.right-mapRect.left,bottom:controlRect.bottom-mapRect.top}:null;
  const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  for(const summary of summaries[level]){
   if(!summary.center)continue;
   const html=`<div class="w2-region-popover"><strong>${esc(summary.name)}</strong><small>${level==='district'?'행정구':'무킴'} · 선택 범위 수도시설</small><dl>${waterLayerMetaV2.filter(([key])=>!['zone','leak'].includes(key)).map(([key,label])=>`<div><dt>${esc(label)}</dt><dd>${fmt(summary.counts[key]||0)}<small>개</small></dd></div>`).join('')}</dl><p>시설·관로 레코드 ${fmt(summary.total)}개<br>선형은 대표 좌표로 한 지역에 집계</p></div>`;
   const origin=map.latLngToContainerPoint(summary.center),halfWidth=level==='district'?62:28,halfHeight=28;
   const offsets=[[0,0],[80,0],[-80,0],[0,-64],[0,64],[80,-64],[80,64],[-80,-64],[-80,64],[160,0],[-160,0],[0,128],[0,-128]];
   const boxAt=([x,y])=>({left:origin.x+x-halfWidth,right:origin.x+x+halfWidth,top:origin.y+y-halfHeight,bottom:origin.y+y+halfHeight});
   const offset=offsets.find(candidate=>{const box=boxAt(candidate);return !obstacles.some(p=>overlaps(box,{left:p.x-23,right:p.x+23,top:p.y-23,bottom:p.y+23}))&&!placed.some(p=>overlaps(box,p))&&(!avoidControl||!overlaps(box,avoidControl));})||[160,0];
   const display=L.point(origin.x+offset[0],origin.y+offset[1]);placed.push(boxAt(offset));const at=map.containerPointToLatLng(display);
   let item=markerCache[level].get(summary.id);
   if(!item){
    const connector=L.polyline([summary.center,at],{pane:'waterSummaryPane',color:'#779eab',weight:1,interactive:false});
    const marker=L.marker(at,{pane:'waterSummaryPane',keyboard:true,title:summary.name+' 수도시설 '+summary.total+'개',icon:L.divIcon({className:'w2-region-marker'+(level==='mukim'?' is-mukim':''),html:level==='mukim'?`<strong>${fmt(summary.total)}</strong>`:`<span>${esc(summary.name)}</span><strong>${fmt(summary.total)}<small>시설</small></strong>`,iconSize:level==='mukim'?[48,48]:[116,47],iconAnchor:level==='mukim'?[24,24]:[58,24]})}).bindPopup(html,{className:'w2-region-popup',minWidth:200,maxWidth:245,autoPanPadding:[30,35]});
    marker.bindTooltip(esc(summary.name)+' · 눌러서 시설별 수량 보기',{direction:'top'});
    item={marker,connector};markerCache[level].set(summary.id,item);
   }
   item.marker.setLatLng(at);item.connector.setLatLngs([summary.center,at]);
   if(!group.hasLayer(item.connector))group.addLayer(item.connector);
   if(!group.hasLayer(item.marker))group.addLayer(item.marker);
  }
 };
 map.on('zoomend',update);update();
 return group;
}
