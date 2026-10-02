/* Historical report geography is a place reference, never an observed incident point. */
function disasterHistoryMapLocations({event=null,locations=[],selectedDistrict='전체',selectedMukim='전체'}={}){
  const eventLocationIds=new Set((event?.locations||[]).map(location=>location.id));
  return locations.filter(location=>
    (!event||location.eventId===event.id||(!location.eventId&&eventLocationIds.has(location.id)))&&
    (selectedDistrict==='전체'||location.district===selectedDistrict)&&
    (selectedMukim==='전체'||(selectedMukim==='미확인'?!location.mukimId:location.mukimId===selectedMukim))
  );
}

function disasterHistoryReferenceGrade(reference){
  const grade=typeof reference.confidence==='string'?reference.confidence:reference.confidence?.grade;
  return ['confirmed_place','plausible'].includes(grade)?grade:'review';
}

function disasterHistoryReferencePoint(reference){
  return Number.isFinite(reference?.lat)&&Number.isFinite(reference?.lng)&&Math.abs(reference.lat)<=90&&Math.abs(reference.lng)<=180;
}

function disasterHistoryMapPadding(map){
  const width=map.getSize().x;
  const overlay=map.getContainer().parentElement.querySelector('.dh-map-overlay');
  const overlayWidth=map._bruneiControlWidth??(overlay?.getBoundingClientRect().width||0);
  return {paddingTopLeft:[Math.min(overlayWidth+28,width*.43),32],paddingBottomRight:[32,52],animate:false};
}

function mountDisasterHistoryMap({event=null,locations=[],selectedDistrict='전체',selectedMukim='전체',selectedLocationId=null,showBoundaries=true,showMukims=true,showPoints=true,preserveView=false,onSelectLocation=()=>{},onSelectDistrict=()=>{},onSelectMukim=()=>{}}={}){
  if(window.WindyGIS?.supported())return WindyGIS.mount('history',{event,locations,selectedDistrict,selectedMukim,selectedLocationId,showBoundaries,showMukims,showPoints,onSelectLocation,onSelectDistrict,onSelectMukim});
  const map=createMapV2('disaster-history-map','disaster-history-map',[4.68,114.75],9);
  for(const [name,zIndex] of [['historyDistricts',410],['historyMukims',420],['historyAreaLabels',430],['historyReferences',450]]){
    const pane=map.getPane(name)||map.createPane(name);pane.style.zIndex=zIndex;
    if(name==='historyAreaLabels')pane.style.pointerEvents='none';
  }
  const scoped=disasterHistoryMapLocations({event,locations,selectedDistrict,selectedMukim});
  const affectedDistricts=new Set(scoped.map(location=>location.district).filter(Boolean));
  const districtBounds=new Map(),mukimBounds=new Map();
  const districtLayer=L.geoJSON(ndmcDistricts,{
    pane:'historyDistricts',
    style:feature=>{
      const id=feature.properties.district_id,selected=id===selectedDistrict,affected=affectedDistricts.has(id);
      return {color:selected?'#ffda75':affected?'#d1dcec':'#9eafc2',weight:selected?3.2:affected?2.5:1.7,opacity:1,fillColor:selected?'#ffda75':'#a4b5d7',fillOpacity:selected?.07:affected?.055:.008,className:'dh-map-district'};
    },
    onEachFeature:(feature,layer)=>{
      const p=feature.properties;
      districtBounds.set(p.district_id,layer.getBounds());
      layer.bindTooltip(esc(p.name_ko||p.name_en),{pane:'historyAreaLabels',permanent:true,direction:'center',className:'dh-district-label'+(p.district_id===selectedDistrict?' is-selected':''),opacity:1,interactive:false});
      layer.on('click',()=>onSelectDistrict(p.district_id));
    }
  });
  if(showBoundaries)districtLayer.addTo(map);
  const mukimLayer=L.geoJSON({type:'FeatureCollection',features:adminMukimsForDistrict(selectedDistrict)},{
    pane:'historyMukims',
    style:feature=>{
      const selected=feature.properties.mukim_id===selectedMukim;
      return {color:selected?'#ffda75':'#b5a2f3',weight:selected?3.2:1.3,opacity:selected?1:.85,dashArray:selected?null:'5 4',fillColor:selected?'#ffda75':'#b5a2f3',fillOpacity:selected?.085:.008,className:'dh-map-mukim'};
    },
    onEachFeature:(feature,layer)=>{
      const p=feature.properties;
      mukimBounds.set(p.mukim_id,layer.getBounds());
      if(p.mukim_id===selectedMukim)layer.bindTooltip(esc(p.name_en),{pane:'historyAreaLabels',permanent:true,direction:'center',className:'dh-mukim-label is-selected',opacity:1,interactive:false});
      layer.on('click',()=>onSelectMukim(p.mukim_id));
    }
  });
  if(showMukims)mukimLayer.addTo(map);

  // One source point may support several report rows. Preserve its associated rows,
  // but draw the point once so duplicated reporting cannot look like incident density.
  const references=new Map();
  for(const location of scoped)for(const reference of location.references||[]){
    if(!disasterHistoryReferencePoint(reference))continue;
    const id=reference.candidateId||reference.id||`${reference.lat},${reference.lng}:${reference.name||reference.reportedName||''}`;
    if(!references.has(id))references.set(id,{id,reference,locations:[]});
    references.get(id).locations.push(location);
  }
  const referenceLayer=L.layerGroup(),selectedReferenceBounds=L.latLngBounds([]);
  if(showPoints)referenceLayer.addTo(map);
  let confirmed=0,plausible=0,review=0;
  for(const entry of references.values()){
    const {reference}=entry,grade=disasterHistoryReferenceGrade(reference),needsReview=grade==='review';
    if(grade==='confirmed_place')confirmed++;else if(grade==='plausible')plausible++;else review++;
    const selectedLocation=entry.locations.find(location=>location.id===selectedLocationId),selected=!!selectedLocation;
    const location=selectedLocation||entry.locations[0],coords=[reference.lat,reference.lng];
    const role=needsReview?'추가 검토 후보 · 실제 피해 좌표 미확인':'GIS 지명 참조 · 실제 피해 좌표 미확인';
    const name=reference.name||reference.reportedName||location.name;
    const marker=L.marker(coords,{pane:'historyReferences',icon:dashboardDisasterIcon({selected,review:needsReview}),zIndexOffset:selected?900:0,title:name,keyboard:true,bubblingMouseEvents:false});
    marker.bindTooltip(esc(name),{direction:'top',className:'dh-reference-label'});
    marker.bindPopup(`<div class="dh-reference-popup"><strong>${esc(name)}</strong><span>${role}</span></div>`,{className:'dh-map-popup',maxWidth:255,closeButton:false});
    marker.on('click',()=>onSelectLocation(location.id));
    marker.addTo(referenceLayer);
    marker._historyReference={candidateId:entry.id,locationIds:entry.locations.map(row=>row.id),grade,geometryIsIncidentLocation:false};
    if(selected)selectedReferenceBounds.extend(coords);
  }
  referenceLayer.eachLayer(marker=>{if(marker._historyReference.locationIds.includes(selectedLocationId))marker.setZIndexOffset(900);});

  const affectedBounds=L.latLngBounds([]);
  for(const district of affectedDistricts){const bounds=districtBounds.get(district);if(bounds?.isValid())affectedBounds.extend(bounds);}
  const referenceBounds=L.latLngBounds([...references.values()].map(entry=>[entry.reference.lat,entry.reference.lng]));
  // District representative coordinates are only a fallback for framing. They are
  // not drawn as points and never contribute to the reference-point count.
  const fallbackBounds=L.latLngBounds(scoped.filter(location=>disasterHistoryReferencePoint(location.districtReference)).map(location=>[location.districtReference.lat,location.districtReference.lng]));
  const scopeBounds=mukimBounds.get(selectedMukim)||districtBounds.get(selectedDistrict);
  const baseBounds=scopeBounds?.isValid()?scopeBounds:affectedBounds.isValid()?affectedBounds:referenceBounds.isValid()?referenceBounds:fallbackBounds.isValid()?fallbackBounds:districtLayer.getBounds();
  const fit=bounds=>{if(bounds?.isValid())map.fitBounds(bounds,{...disasterHistoryMapPadding(map),maxZoom:13});};
  map._fit=()=>fit(baseBounds);
  if(!preserveView)fit(selectedReferenceBounds.isValid()?selectedReferenceBounds:baseBounds);
  map._historyLayers={districts:districtLayer,mukims:mukimLayer,references:referenceLayer,districtBounds,mukimBounds};
  map._historyStats={locations:scoped.length,referencePoints:references.size,confirmedPlaceReferences:confirmed,plausibleReferences:plausible,reviewReferences:review,unlocatedLocations:scoped.filter(location=>!(location.references||[]).some(disasterHistoryReferencePoint)).length,affectedDistricts:[...affectedDistricts],incidentPoints:0,heatPoints:0};
  return map;
}
