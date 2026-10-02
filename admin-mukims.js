'use strict';

// GADM administrative geometry is a reference layer. Spatial matches remain derived,
// and never replace the location supplied in an original record.
let adminMukims={type:'FeatureCollection',features:[],metadata:{}};
let adminMukimLoadError=false;
const adminGeometryCache=new WeakMap();
const adminIntersectionCache=new WeakMap();
async function loadAdminMukims(){
 try{const response=await fetch('assets/admin-mukims.geojson');if(!response.ok)throw new Error('Mukim GIS '+response.status);const data=await response.json();if(data.type!=='FeatureCollection'||!Array.isArray(data.features))throw new Error('Invalid Mukim GIS');adminMukims=data;adminMukimLoadError=false;}
 catch(error){adminMukimLoadError=true;console.warn('무킴 경계 자료를 불러오지 못했습니다.',error.message);}
}
function adminDistrictLabel(d){return {'전체':'전체 지역','Brunei-Muara':'브루네이-무아라','Tutong':'투통','Belait':'벨라잇','Temburong':'템부롱'}[d]||d;}
function adminMukimsForDistrict(d='전체'){return adminMukims.features.filter(f=>d==='전체'||f.properties.district_id===d).sort((a,b)=>a.properties.name_en.localeCompare(b.properties.name_en));}
function adminMukimById(id){return adminMukims.features.find(f=>f.properties.mukim_id===id)||null;}
function adminMukimLabel(id){return id==='전체'?'전체 무킴':id==='미확인'?'무킴 미확인':adminMukimById(id)?.properties.name_en||'무킴 미확인';}
function adminValidCoords(coords){return Array.isArray(coords)&&coords.length===2&&coords.every(Number.isFinite)&&Math.abs(coords[0])<=90&&Math.abs(coords[1])<=180;}
function adminOnSegment(p,a,b){const cross=(p[1]-a[1])*(b[0]-a[0])-(p[0]-a[0])*(b[1]-a[1]);return Math.abs(cross)<1e-10&&p[0]>=Math.min(a[0],b[0])-1e-10&&p[0]<=Math.max(a[0],b[0])+1e-10&&p[1]>=Math.min(a[1],b[1])-1e-10&&p[1]<=Math.max(a[1],b[1])+1e-10;}
function adminPointInRing(p,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if(adminOnSegment(p,a,b))return 2;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside?1:0;}
function adminPointInPolygon(p,rings){if(!rings.length)return false;const outer=adminPointInRing(p,rings[0]);if(!outer)return false;if(outer===2)return true;for(const hole of rings.slice(1)){const hit=adminPointInRing(p,hole);if(hit===2)return true;if(hit===1)return false;}return true;}
function adminPointInGeometry(p,g){if(g?.type==='Polygon')return adminPointInPolygon(p,g.coordinates);if(g?.type==='MultiPolygon')return g.coordinates.some(rings=>adminPointInPolygon(p,rings));if(g?.type==='GeometryCollection')return g.geometries.some(geometry=>adminPointInGeometry(p,geometry));return false;}
function adminResolveMukim(coords,district='전체'){
 if(!adminValidCoords(coords))return null;
 const point=[coords[1],coords[0]],matches=adminMukimsForDistrict(district).filter(f=>adminPointInGeometry(point,f.geometry));
 // Shared boundary points have no unique assignment.
 return matches.length===1?matches[0]:null;
}
function adminEventDistricts(c){return c.districts||[c.district||(OPS_DISTRICTS.includes(c.area)?c.area:'Brunei-Muara')];}
function adminEventMukim(c){
 const declared=adminMukimById(c.mukimId||c.raw?.mukimId),districts=adminEventDistricts(c);
 if(declared&&districts.includes(declared.properties.district_id))return declared;
 if(c.historical)return null;
 const resolved=adminResolveMukim(c.coords,districts.length===1?districts[0]:'전체');
 return resolved&&districts.includes(resolved.properties.district_id)?resolved:null;
}
function adminEventInRegion(c,district='전체',mukim='전체'){
 if(typeof dhReportsForEvent==='function'&&dhReportsForEvent(c.id).some(report=>(district==='전체'||(district==='미확인'?!report.district:report.district===district))&&(!mukim||mukim==='전체'||(mukim==='미확인'?!report.mukimId:report.mukimId===mukim))))return true;
 if(c.historical&&typeof disasterHistoryData!=='undefined'&&disasterHistoryData.locations?.length){
  return (c.raw?.locations||disasterHistoryData.locations.filter(l=>l.eventId===c.id)).some(l=>(district==='전체'||(district==='미확인'?!l.district:l.district===district))&&(!mukim||mukim==='전체'||(mukim==='미확인'?!l.mukimId:l.mukimId===mukim)));
 }
 if(district!=='전체'&&!adminEventDistricts(c).includes(district))return false;
 if(!mukim||mukim==='전체')return true;
 const resolved=adminEventMukim(c);return mukim==='미확인'?!resolved:resolved?.properties.mukim_id===mukim;
}
function adminGeometryInfo(g){
 if(adminGeometryCache.has(g))return adminGeometryCache.get(g);
 const points=[],segments=[];
 const line=(coords,closed=false)=>{points.push(...coords);for(let i=1;i<coords.length;i++)segments.push([coords[i-1],coords[i]]);if(closed&&coords.length>2)segments.push([coords.at(-1),coords[0]]);};
 const walk=geometry=>{if(!geometry)return;const c=geometry.coordinates;switch(geometry.type){case 'Point':points.push(c);break;case 'MultiPoint':points.push(...c);break;case 'LineString':line(c);break;case 'MultiLineString':c.forEach(x=>line(x));break;case 'Polygon':c.forEach(x=>line(x,true));break;case 'MultiPolygon':c.forEach(p=>p.forEach(x=>line(x,true)));break;case 'GeometryCollection':geometry.geometries.forEach(walk);}};
 walk(g);const box=[Infinity,Infinity,-Infinity,-Infinity];for(const p of points){box[0]=Math.min(box[0],p[0]);box[1]=Math.min(box[1],p[1]);box[2]=Math.max(box[2],p[0]);box[3]=Math.max(box[3],p[1]);}const info={points,segments,box};if(g)adminGeometryCache.set(g,info);return info;
}
function adminSegmentsIntersect(a,b,c,d){
 if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))return false;
 const orient=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const x=orient(a,b,c),y=orient(a,b,d),z=orient(c,d,a),w=orient(c,d,b);
 return x*y<0&&z*w<0||adminOnSegment(c,a,b)||adminOnSegment(d,a,b)||adminOnSegment(a,c,d)||adminOnSegment(b,c,d);
}
function adminGeometryIntersects(a,b){
 if(!a||!b)return false;const x=adminGeometryInfo(a),y=adminGeometryInfo(b),ab=x.box,bb=y.box;
 if(ab[2]<bb[0]||bb[2]<ab[0]||ab[3]<bb[1]||bb[3]<ab[1])return false;
 if(x.points.some(p=>adminPointInGeometry(p,b))||y.points.some(p=>adminPointInGeometry(p,a)))return true;
 return x.segments.some(([p,q])=>y.segments.some(([r,s])=>adminSegmentsIntersect(p,q,r,s)));
}
function adminFeatureInRegion(feature,district='전체',mukim='전체'){
 if(district==='전체'&&(!mukim||mukim==='전체'))return true;
 const key=district+'|'+mukim;let cache=adminIntersectionCache.get(feature);if(!cache){cache=new Map();adminIntersectionCache.set(feature,cache);}if(cache.has(key))return cache.get(key);
 const districts=ndmcDistricts.features.filter(f=>district==='전체'||f.properties.district_id===district);
 let result=district==='전체'||districts.some(f=>adminGeometryIntersects(feature.geometry,f.geometry));
 if(result&&mukim&&mukim!=='전체'){
  if(mukim==='미확인')result=!adminMukimsForDistrict(district).some(f=>adminGeometryIntersects(feature.geometry,f.geometry));
  else{const boundary=adminMukimById(mukim);result=!!boundary&&(district==='전체'||boundary.properties.district_id===district)&&adminGeometryIntersects(feature.geometry,boundary.geometry);}
 }
 cache.set(key,result);return result;
}
function adminMukimSelect({id,district='전체',mukim='전체',rows=[]}){
 const features=adminMukimsForDistrict(district),scoped=rows.filter(c=>adminEventInRegion(c,district)),counts=new Map();let unknown=0;
 for(const c of scoped){const f=adminEventMukim(c);if(f)counts.set(f.properties.mukim_id,(counts.get(f.properties.mukim_id)||0)+1);else unknown++;}
 const option=f=>`<option value="${esc(f.properties.mukim_id)}" ${mukim===f.properties.mukim_id?'selected':''}>${esc(f.properties.name_en)} · ${counts.get(f.properties.mukim_id)||0}건</option>`;
 const options=district==='전체'?OPS_DISTRICTS.map(d=>`<optgroup label="${esc(adminDistrictLabel(d))}">${features.filter(f=>f.properties.district_id===d).map(option).join('')}</optgroup>`).join(''):features.map(option).join('');
 return `<label class="admin-mukim-select" for="${id}"><span>무킴 <small>Mukim · ${features.length}개</small></span><select id="${id}" ${features.length?'':'disabled'}><option value="전체" ${mukim==='전체'?'selected':''}>전체 무킴 · ${scoped.length}건</option>${options}<option value="미확인" ${mukim==='미확인'?'selected':''}>무킴 미확인 · ${unknown}건</option></select></label>`;
}

function adminMukimFormOptions(district){return '<option value="">미확인 · 좌표로 GIS 대조 가능</option>'+adminMukimsForDistrict(district).map(f=>`<option value="${esc(f.properties.mukim_id)}">${esc(f.properties.name_en)}</option>`).join('');}
