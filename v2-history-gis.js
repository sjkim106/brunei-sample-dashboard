'use strict';

let ndmcPlaceCandidates={candidates:[],coverage:{}};
Object.assign(state,{historyCandidate:null,historyShowCandidates:true,historyShowReview:false});
const baseHistoricalV2=historicalV2,baseHistoricDetailV2=historicDetailV2;
async function loadPlaceCandidatesV2(){
  try{const r=await fetch('assets/ndmc-location-candidates.json');if(r.ok)ndmcPlaceCandidates=await r.json();}catch(e){console.warn('GIS 지명 대조자료 읽기 실패',e);}
}
function candidateIdV2(c){return c.candidateId||c.id;}
function candidateLocationIdsV2(c){return c.locationIds||c.reportLocationIds||[];}
function candidateGradeV2(c){return typeof c.confidence==='string'?c.confidence:c.confidence?.grade||'review';}
function candidateGradeLabelV2(c){return {confirmed_place:'지명·구역 일치',plausible:'일부 근거 일치',review:'추가 검토'}[candidateGradeV2(c)]||'추가 검토';}
function candidatesForEventV2(e){const ids=new Set(e?.locations.map(l=>l.id)||[]);return ndmcPlaceCandidates.candidates.filter(c=>candidateLocationIdsV2(c).some(id=>ids.has(id)));}
function candidateForLocationV2(id){return ndmcPlaceCandidates.candidates.filter(c=>candidateLocationIdsV2(c).includes(id));}
function candidateHasPointV2(c){return Number.isFinite(c.lat)&&Number.isFinite(c.lng);}
function selectedCandidateV2(){return candidatesForEventV2(historySelectionV2()).find(c=>candidateIdV2(c)===state.historyCandidate)||null;}
function candidateTypeLabelV2(c){return c.geometryRole==='public_facility_reference_point'||c.precision==='facility_reference'?'마을 내 시설 참조점':'공개 지도 지명 참조점';}
function candidateButtonV2(c){return `<button class="btn small ${candidateGradeV2(c)==='review'?'':'teal'}" data-action="v2-history-candidate" data-candidate-id="${esc(candidateIdV2(c))}">${icon('pin')}${candidateGradeV2(c)==='review'?'후보 검토':'GIS 참조점'}</button>`;}
historicalV2=function(){
  const e=historySelectionV2(),cs=candidatesForEventV2(e),matched=cs.filter(c=>candidateHasPointV2(c)&&candidateGradeV2(c)!=='review').length,review=cs.filter(c=>candidateGradeV2(c)==='review').length;
  let html=baseHistoricalV2();
  html=html.replace('대표 위치 표시','GIS 지명 대조').replace('구 단위 대표 위치</strong><span>실제 피해 지점의 좌표가 아닙니다','GIS 지명 참조 위치</strong><span>지명의 위치를 유추한 표시 · 실제 피해 좌표 미확인');
  html=html.replace('지도 대표 위치','구 단위 대표 위치');
  const controls=`<div class="v2-gis-controls"><div><strong>${icon('pin')}지명으로 위치 좁히기</strong><span>선택 문서의 참조점 ${matched}개 · 검토 후보 ${review}개</span></div><label><input id="v2-history-show-candidates" type="checkbox" ${state.historyShowCandidates?'checked':''}>GIS 지명 참조</label><label><input id="v2-history-show-review" type="checkbox" ${state.historyShowReview?'checked':''}>검토 후보</label></div>`;
  html=html.replace('<div class="v2-history-map">',controls+'<div class="v2-history-map">');
  html=html.replace('<span style="margin-left:auto">지점 이동·추정 보정 없음</span>',`<span class="legend-item"><i class="legend-dot" style="background:#158f91"></i>GIS 지명 참조</span><span class="legend-item"><i class="legend-dot" style="background:#d79a3c"></i>검토 후보</span>`);
  html=html.replace('<div class="table-scroll v2-location-table">',candidateDetailV2(selectedCandidateV2(),e)+'<div class="table-scroll v2-location-table">');
  return html;
};
function candidateDetailV2(c,e){
  if(!c)return `<div class="v2-gis-intro"><strong>마을·지역과 GIS를 연결했습니다.</strong><span>아래의 GIS 참조점 또는 지도 표식을 선택하면 일치 근거와 해당 지역의 피해 내용을 함께 확인합니다.</span></div>`;
  const rows=e.locations.filter(l=>candidateLocationIdsV2(c).includes(l.id)),fields=c.sourceProperties||c.sourceFields||{},reason=c.basis||(typeof c.confidence==='object'?c.confidence.reasons.join(' '):c.method),sourceIds=c.sourceFeatureIds||[c.sourceFeatureId];
  return `<div class="v2-gis-detail"><div class="between"><div><span class="v2-overline">선택 지역 · GIS 대조</span><h3>${esc(c.name||c.reportedName)} ${badge(candidateGradeLabelV2(c),candidateGradeV2(c)==='review'?'amber':'teal')}</h3></div>${button('선택 해제','v2-history-candidate-clear','small ghost','close')}</div><p>${esc(candidateTypeLabelV2(c))} · 실제 피해 지점·피해 범위는 미확인</p><div class="v2-gis-impact">${rows.flatMap(l=>l.impacts||[]).map(m=>`<span>${esc(m.label)} <strong>${esc(m.value)}<small>${esc(m.unit)}</small></strong></span>`).join('')||'<span>보고서의 관련 지역 · 확정 피해 집계 없음</span>'}</div><dl><dt>참조 시설·지명</dt><dd>${esc(fields.BUILDING_N||c.matchedPlaceName||c.name||c.reportedName)}</dd><dt>GIS 마을·무킴</dt><dd>${esc(fields.KG_NAME||c.matchedPlaceName||'—')} · ${esc(fields.MUKIM_NAME||c.mukim||'—')}</dd><dt>위치 근거</dt><dd>${esc(c.sourceDataset||'공개 지명 자료')} ${sourceIds.filter(x=>x!=null).length?'· FID '+sourceIds.filter(x=>x!=null).join(', '):''}<small>${esc(reason||c.method||'')}</small></dd><dt>참조 좌표</dt><dd>${candidateHasPointV2(c)?`${c.lat.toFixed(6)}, ${c.lng.toFixed(6)} · WGS 84`:'좌표 미확보'}</dd></dl>${(c.conflicts||[]).length?`<div class="v2-gis-conflicts">${icon('info')}<span>${c.conflicts.map(esc).join('<br>')}</span></div>`:''}<div class="v2-gis-links">${rows.slice(0,3).map(l=>historicSourceLinkV2(e,l.page,'보고서 '+l.page+'쪽')).join('')}${c.sourceUrl?`<a class="v2-source-link" href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">GIS 출처 확인 ${icon('chevron')}</a>`:''}${button('매칭 근거 전체','v2-history-candidate-evidence','small ghost','file')}</div></div>`;
}
historicLocationsV2=function(e){return `<div class="table-scroll v2-location-table"><table><thead><tr><th>지역·도로</th><th>보고서 내용</th><th>위치 근거</th><th>원문</th></tr></thead><tbody>${e.locations.map(l=>{const cs=candidateForLocationV2(l.id);return `<tr class="${state.historyLocation===l.id||cs.some(c=>candidateIdV2(c)===state.historyCandidate)?'selected':''}"><td><strong>${esc(l.name)}</strong><small>${esc(l.district||'')}</small></td><td>${(l.impacts||[]).map(m=>`${esc(m.label)} <b>${esc(m.value)}</b> ${esc(m.unit||'')}`).join('<br>')||esc(l.note||'보고서의 관련 지역')}${l.note&&l.impacts?.length?`<small>${esc(l.note)}</small>`:''}</td><td>${cs.length?cs.map(candidateButtonV2).join(' '):Number.isFinite(l.lat)&&Number.isFinite(l.lng)?`<button class="btn small" data-action="v2-history-location" data-location-id="${l.id}">구 대표점</button>`:badge('좌표 미확보')}${cs.length?'<small>피해 좌표 미확인</small>':''}</td><td>${historicSourceLinkV2(e,l.page,l.page+'쪽')}</td></tr>`;}).join('')}</tbody></table></div>`;};
mountHistoryV2=function(){
  const m=createMapV2('history-map-v2','archive',[4.6,114.7],9),e=historySelectionV2();if(!e)return;
  L.geoJSON(ndmcDistricts,{style:f=>({color:'#407e9d',weight:1.3,fillColor:'#4f9faf',fillOpacity:.035,dashArray:'5 5'}),onEachFeature:(f,l)=>l.bindTooltip(esc(f.properties.NAME_1||f.properties.name||'구 경계'))}).addTo(m);
  const districtPoints=e.locations.filter(l=>Number.isFinite(l.lat)&&Number.isFinite(l.lng)),cs=candidatesForEventV2(e).filter(c=>candidateHasPointV2(c)&&state.historyShowCandidates&&(state.historyShowReview||candidateGradeV2(c)!=='review'));
  const points=cs.length?cs.map(c=>[c.lat,c.lng]):districtPoints.map(l=>[l.lat,l.lng]);
  const districtLayer=L.layerGroup();
  for(const loc of districtPoints)L.circleMarker([loc.lat,loc.lng],{radius:8,color:'#fff',weight:2,fillColor:'#6d92ac',fillOpacity:.8}).addTo(districtLayer).bindTooltip(`${esc(loc.name)} · 구 단위 대표 위치`).on('click',()=>{state.historyLocation=loc.id;state.historyCandidate=null;render();});
  if(!cs.length)districtLayer.addTo(m);
  for(const c of cs){const active=candidateIdV2(c)===state.historyCandidate,review=candidateGradeV2(c)==='review',color=review?'#d49a43':'#178e93',marker=L.circleMarker([c.lat,c.lng],{radius:active?11:8,color:active?'#193f51':'#fff',weight:active?3:2,fillColor:color,fillOpacity:.95,dashArray:review?'3 3':null}).addTo(m);
    marker.bindTooltip(`${esc(c.name||c.reportedName)}${review?" · 검토":""}`,{direction:'top',permanent:cs.length<=12,className:'v2-place-tooltip',offset:[0,-8]});
    marker.on('click',()=>selectCandidateV2(candidateIdV2(c),false));
  }
  L.control.layers(null,{'구 단위 대표점':districtLayer},{position:'topright',collapsed:true}).addTo(m);
  m._fit=()=>{if(points.length)m.fitBounds(points,{padding:[55,65],maxZoom:13});};
  if(!state.historyMapMounted){m._fit();state.historyMapMounted=true;}
};
function selectCandidateV2(id,zoom=true){
  const c=ndmcPlaceCandidates.candidates.find(c=>candidateIdV2(c)===id);if(!c)return;
  state.historyCandidate=id;state.historyLocation=candidateLocationIdsV2(c)[0];state.historyShowCandidates=true;
  if(candidateGradeV2(c)==='review')state.historyShowReview=true;
  render();
  if(zoom&&candidateHasPointV2(c)){state.historyMapMounted=true;state.mapViews.archive={center:[c.lat,c.lng],zoom:14};}
}
function handleHistoryGisV2(action,el){
  if(action==='v2-history-select'||action==='v2-overview-history'){state.historyCandidate=null;state.historyMapMounted=false;delete state.mapViews.archive;return false;}
  if(action==='v2-history-candidate'){selectCandidateV2(el.dataset.candidateId);return true;}
  if(action==='v2-history-candidate-clear'){state.historyCandidate=null;state.historyLocation=null;render();return true;}
  if(action==='v2-history-candidate-evidence'){
    const c=selectedCandidateV2();if(c)modal('GIS 지명 매칭 근거',candidateDetailV2(c,historySelectionV2()).replace(button('매칭 근거 전체','v2-history-candidate-evidence','small ghost','file'),'')+`<div class="dataset-card"><strong>추정 방법</strong><p>${esc(c.method||'')}</p></div><div class="dataset-card"><strong>원천 파일</strong><p>${esc(c.sourcePath||c.sourceUrl||'')}</p></div><div class="dataset-card"><strong>활용 범위</strong><p>${esc(c.safeUse||'지명 탐색을 위한 참조 위치')}</p></div>`,button('닫기','close-modal'),true);return true;
  }
  if(action==='v2-history-download'){
    const blob=new Blob([JSON.stringify({reports:ndmcHistory,placeMatching:ndmcPlaceCandidates},null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='NDMC_재난기록_GIS매칭.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('보고서 전사와 GIS 지명 매칭 근거를 내려받았습니다.');return true;
  }
  return false;
}
function changeHistoryGisV2(el){
  if(el.id==='v2-history-hazard'||el.id==='v2-history-district'){state.historyCandidate=null;return false;}
  if(el.id==='v2-history-show-candidates'||el.id==='v2-history-show-review'){
    state[el.id==='v2-history-show-review'?'historyShowReview':'historyShowCandidates']=el.checked;state.historyMapMounted=false;delete state.mapViews.archive;render();return true;
  }return false;
}
