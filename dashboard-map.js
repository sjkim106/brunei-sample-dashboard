/* Dashboard GIS uses supplied administrative reference geometry and active event coordinates. */
function dashboardValidCoords(coords){
  return Array.isArray(coords)&&coords.length===2&&coords.every(Number.isFinite)&&Math.abs(coords[0])<=90&&Math.abs(coords[1])<=180;
}

function dashboardDisasterIcon({selected=false,review=false,active=false}={}){
  return L.divIcon({
    className:'disaster-event-marker'+(selected?' is-selected':'')+(review?' is-review':'')+(active?' is-active':' is-historical'),
    html:'<span class="disaster-event-symbol" aria-hidden="true">!</span>',
    iconSize:[32,32],iconAnchor:[16,16],tooltipAnchor:[0,-17],popupAnchor:[0,-16]
  });
}

function dashboardHeatPalette(value){
  const stops=[[0,[35,139,212]],[.3,[25,207,191]],[.6,[191,220,67]],[.8,[255,184,55]],[1,[245,85,53]]];
  for(let i=1;i<stops.length;i++){
    if(value<=stops[i][0]){
      const [start,a]=stops[i-1],[end,b]=stops[i],t=(value-start)/(end-start);
      return a.map((channel,j)=>Math.round(channel+(b[j]-channel)*t));
    }
  }
  return stops.at(-1)[1];
}

/* Each point adds the same Gaussian kernel. No impact, asset or historical counts enter this layer. */
const DashboardHeatLayer=L.Layer.extend({
  initialize(coords,options={}){this._coords=coords;this._radius=options.radius||58;},
  onAdd(map){
    this._map=map;
    this._canvas=L.DomUtil.create('canvas','ops-event-heatmap');
    this._canvas.style.cssText='position:absolute;pointer-events:none;opacity:.82;';
    this._canvas.setAttribute('aria-hidden','true');
    map.getPane('dashboardHeat').appendChild(this._canvas);
    map.on('move zoom resize',this._queueDraw,this);
    this._draw();
  },
  onRemove(map){
    map.off('move zoom resize',this._queueDraw,this);
    if(this._frame)L.Util.cancelAnimFrame(this._frame);
    this._frame=null;
    this._canvas.remove();
    this._canvas=null;
    this._map=null;
  },
  _queueDraw(){
    if(!this._frame)this._frame=L.Util.requestAnimFrame(()=>{this._frame=null;this._draw();});
  },
  _draw(){
    if(!this._map||!this._canvas)return;
    const size=this._map.getSize(),width=Math.round(size.x),height=Math.round(size.y);
    if(!width||!height)return;
    const canvas=this._canvas,context=canvas.getContext('2d');
    canvas.width=width;canvas.height=height;
    canvas.style.width=width+'px';canvas.style.height=height+'px';
    L.DomUtil.setPosition(canvas,this._map.containerPointToLayerPoint([0,0]));
    const density=new Float32Array(width*height),radius=this._radius,radiusSquared=radius*radius;
    let peak=0;
    for(const coords of this._coords){
      const point=this._map.latLngToContainerPoint(coords);
      if(point.x<-radius||point.y<-radius||point.x>width+radius||point.y>height+radius)continue;
      const left=Math.max(0,Math.floor(point.x-radius)),right=Math.min(width-1,Math.ceil(point.x+radius));
      const top=Math.max(0,Math.floor(point.y-radius)),bottom=Math.min(height-1,Math.ceil(point.y+radius));
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
        const distanceSquared=(x-point.x)**2+(y-point.y)**2;
        if(distanceSquared>radiusSquared)continue;
        const index=y*width+x;
        density[index]+=Math.exp(-distanceSquared/(radiusSquared/5));
        peak=Math.max(peak,density[index]);
      }
    }
    const pixels=context.createImageData(width,height),scale=Math.max(2,peak);
    for(let i=0;i<density.length;i++){
      if(density[i]<.018)continue;
      const value=Math.min(1,density[i]/scale),color=dashboardHeatPalette(value),offset=i*4;
      pixels.data[offset]=color[0];pixels.data[offset+1]=color[1];pixels.data[offset+2]=color[2];
      pixels.data[offset+3]=Math.round(Math.min(.8,density[i]*.62)*255);
    }
    context.putImageData(pixels,0,0);
    this._peak=peak;
  }
});

function dashboardMapPadding(map){
  const width=map.getSize().x,overlay=map.getContainer().parentElement.querySelector('.ops-map-overlay');
  const overlayWidth=map._bruneiControlWidth??(overlay?.getBoundingClientRect().width||(width>600?190:132));
  return {paddingTopLeft:[Math.min(overlayWidth+24,width*.4),26],paddingBottomRight:[28,35],animate:false};
}

function mountDashboardMap({rows=[],selectedId=null,selectedDistrict='전체',selectedMukim='전체',showHeat=true,showBoundaries=true,showMukims=true,showPoints=true,focusEvent=false,preserveView=false,onSelectDistrict=()=>{},onSelectMukim=()=>{},onSelectEvent=()=>{}}={}){
  if(window.WindyGIS?.supported())return WindyGIS.mount('live',{rows,selectedId,selectedDistrict,selectedMukim,showHeat,showBoundaries,showMukims,showPoints,focusEvent,onSelectDistrict,onSelectMukim,onSelectEvent});
  const map=createMapV2('ops-map','ops-map',[4.68,114.75],9);
  for(const [name,zIndex] of [['dashboardHeat',350],['dashboardDistricts',410],['dashboardMukims',420],['dashboardAreaLabels',430],['dashboardEvents',450]]){
    const pane=map.getPane(name)||map.createPane(name);pane.style.zIndex=zIndex;
    if(name==='dashboardHeat'||name==='dashboardAreaLabels')pane.style.pointerEvents='none';
  }
  const located=rows.filter(row=>!row.historical&&row.status!=='종결'&&dashboardValidCoords(row.coords));
  const districtBounds=new Map();
  const boundaries=L.geoJSON(ndmcDistricts,{
    pane:'dashboardDistricts',
    style:feature=>{
      const selected=feature.properties.district_id===selectedDistrict;
      return {color:selected?'#ffda75':'#c1d0df',weight:selected?3.2:2.2,opacity:1,fillColor:selected?'#ffda75':'#c1d0df',fillOpacity:selected?.065:.012,className:'ops-map-district'};
    },
    onEachFeature:(feature,layer)=>{
      const properties=feature.properties,selected=properties.district_id===selectedDistrict;
      districtBounds.set(properties.district_id,layer.getBounds());
      layer.bindTooltip(esc(properties.name_ko||properties.name_en),{pane:'dashboardAreaLabels',permanent:true,direction:'center',className:'ops-district-map-label'+(selected?' is-selected':''),opacity:1,interactive:false});
      layer.on('click',()=>onSelectDistrict(properties.district_id));
    }
  });
  const mukimFeatures=adminMukimsForDistrict(selectedDistrict),mukimBounds=new Map();
  const mukims=L.geoJSON({type:'FeatureCollection',features:mukimFeatures},{
    pane:'dashboardMukims',
    style:feature=>{
      const selected=feature.properties.mukim_id===selectedMukim;
      return {color:selected?'#ffda75':'#b5a2f3',weight:selected?3.2:1.5,opacity:selected?1:.95,dashArray:selected?null:'5 4',fillColor:selected?'#ffda75':'#b5a2f3',fillOpacity:selected?.09:.012,className:'ops-map-mukim'};
    },
    onEachFeature:(feature,layer)=>{
      const properties=feature.properties;
      mukimBounds.set(properties.mukim_id,layer.getBounds());
      // Keep every boundary selectable, but name only the selected mukim.
      if(properties.mukim_id===selectedMukim){
        layer.bindTooltip(esc(properties.name_en),{
          pane:'dashboardAreaLabels',permanent:true,direction:'center',className:'ops-district-map-label ops-mukim-map-label is-selected',opacity:1,interactive:false
        });
      }
      layer.on('click',()=>onSelectMukim(properties.mukim_id));
    }
  });
  const heat=new DashboardHeatLayer(located.map(row=>row.coords));
  const points=L.layerGroup(located.map(row=>{
    const selected=row.id===selectedId;
    const marker=row.domain==='재난'
      ?L.marker(row.coords,{pane:'dashboardEvents',icon:dashboardDisasterIcon({selected,active:true}),zIndexOffset:selected?900:0,title:row.title,keyboard:true,bubblingMouseEvents:false})
      :L.circleMarker(row.coords,{pane:'dashboardEvents',radius:selected?10:7,color:selected?'#ffffff':'#07131f',weight:selected?3:2,fillColor:'#55dafa',fillOpacity:1,className:'ops-map-event'+(selected?' is-selected':'')});
    marker._dashboardEvent={id:row.id,domain:row.domain};
    return marker.bindTooltip(esc(row.title))
      .on('click',()=>onSelectEvent(row.id));
  }));
  const selectedPoint=points.getLayers()[located.findIndex(row=>row.id===selectedId)];
  points.on('add',()=>{if(selectedPoint?.setZIndexOffset)selectedPoint.setZIndexOffset(900);else selectedPoint?.bringToFront();});
  if(showHeat)heat.addTo(map);
  if(showBoundaries)boundaries.addTo(map);
  if(showMukims)mukims.addTo(map);
  if(showPoints)points.addTo(map);
  const allBounds=boundaries.getBounds();
  const fitBounds=bounds=>{if(bounds?.isValid())map.fitBounds(bounds,{...dashboardMapPadding(map),maxZoom:13});};
  map._fit=()=>fitBounds(allBounds);
  if(!preserveView)fitBounds(mukimBounds.get(selectedMukim)||districtBounds.get(selectedDistrict)||allBounds);
  if(focusEvent&&!preserveView){
    const focused=located.find(row=>row.id===selectedId);
    if(focused){
      map.setView(focused.coords,14,{animate:false});
      const padding=dashboardMapPadding(map);
      map.panBy([-(padding.paddingTopLeft[0]-padding.paddingBottomRight[0])/2,0],{animate:false});
    }
  }
  const mukimCoverage={};
  for(const feature of adminMukims.features){
    const district=feature.properties.district_id;
    mukimCoverage[district]=(mukimCoverage[district]||0)+1;
  }
  map._dashboardLayers={heat,boundaries,mukims,points,districtBounds,mukimBounds};
  map._dashboardStats={locatedEvents:located.length,unlocatedEvents:rows.filter(row=>!row.historical&&row.status!=='종결').length-located.length,districts:districtBounds.size,mukims:mukimBounds.size,mukimCoverage,heatRadius:heat._radius};
  return map;
}
