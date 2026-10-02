'use strict';

// Prototype operating taxonomy, not an official NDMC classification.
// Codes are stable; source labels stay in raw records for traceability.
const OPS_EVENT_TYPES = [
  {code:'flood',domain:'재난',group:'수문·지반',label:'홍수·침수',aliases:['홍수','침수','침수 제보'],color:'#55dafa',basis:'NDMC 홍수 보고'},
  {code:'landslide',domain:'재난',group:'수문·지반',label:'산사태',aliases:['산사태·사면붕괴','사면붕괴'],color:'#deb686',basis:'NDMC 산사태 보고'},
  {code:'coastal_flood',domain:'재난',group:'수문·지반',label:'해안 침수',aliases:['해안침수·월파','월파'],color:'#84bbff',basis:'운영 분류 확장'},
  {code:'strong_wind',domain:'재난',group:'기상·환경',label:'강풍',aliases:[],color:'#a2d9cf',basis:'NDMC 강풍 보고'},
  {code:'lightning',domain:'재난',group:'기상·환경',label:'낙뢰',aliases:[],color:'#ffe08a',basis:'운영 분류 확장'},
  {code:'drought',domain:'재난',group:'기상·환경',label:'가뭄',aliases:[],color:'#d9bc83',basis:'운영 분류 확장'},
  {code:'heatwave',domain:'재난',group:'기상·환경',label:'폭염',aliases:[],color:'#ffb77b',basis:'운영 분류 확장'},
  {code:'haze',domain:'재난',group:'기상·환경',label:'연무·대기질',aliases:['연무','연무·대기질 악화'],color:'#b5bdcf',basis:'운영 분류 확장'},
  {code:'wildfire',domain:'재난',group:'화재',label:'산불·들불',aliases:['산불','들불'],color:'#ffac69',basis:'NDMC 산불 예방계획; 발생 이력 아님'},
  {code:'fire',domain:'재난',group:'화재',label:'화재',aliases:['건축물 화재','건축물·시설 화재'],color:'#ff927b',basis:'운영 분류 확장'},
  {code:'structural_collapse',domain:'재난',group:'시설사고',label:'구조물 붕괴',aliases:[],color:'#c6a4ef',basis:'운영 분류 확장'},
  {code:'hazmat_release',domain:'재난',group:'시설사고',label:'유해물질 누출',aliases:[],color:'#d1df88',basis:'운영 분류 확장'},
  {code:'water_level',domain:'재난',group:'관측·기타',label:'수위 이상',aliases:[],color:'#72cadc',basis:'관측 확인 이벤트; 홍수 확정과 별도'},
  {code:'disaster_other',domain:'재난',group:'관측·기타',label:'기타 재난',aliases:['기타'],color:'#a5b1bc',basis:'운영 분류 확장'},
  {code:'water_leak',domain:'수도',group:'수도',label:'누수',aliases:[],color:'#55dafa'},
  {code:'water_pressure',domain:'수도',group:'수도',label:'압력 이상',aliases:[],color:'#84bbff'},
  {code:'water_failure',domain:'수도',group:'수도',label:'시설 고장',aliases:[],color:'#ffbb66'},
  {code:'water_other',domain:'수도',group:'수도',label:'기타 수도',aliases:['기타'],color:'#a5b1bc'},
  {code:'water_leak_pressure',domain:'수도',group:'수도',label:'누수·압력',aliases:[],color:'#55dafa',legacyOnly:true},
  {code:'water_inspection',domain:'수도',group:'수도',label:'시설 점검',aliases:[],color:'#b5a2f3',legacyOnly:true},
];

function opsTypeCatalog(domain='전체',includeLegacy=true){
  return OPS_EVENT_TYPES.filter(t=>(domain==='전체'||t.domain===domain)&&(includeLegacy||!t.legacyOnly));
}
function opsTypeDefinition(label,domain='재난'){
  return opsTypeCatalog(domain).find(t=>t.label===label||t.aliases.includes(label))||null;
}
function opsRecordTypeInfo(c,domain){
  const field=domain||(['수도','시설'].includes(c.type)?'수도':'재난');
  const fallback={'수도':'누수·압력','시설':'시설 점검','하천':'수위 이상','재난':'침수 제보'};
  const label=c.hazard||fallback[c.type]||c.type||'';
  return opsTypeCatalog(field).find(t=>t.code===c.hazardCode)||opsTypeDefinition(label,field)||{code:null,label,group:'미분류',color:'#a5b1bc'};
}
function opsTypeOptions(domain='전체',selected='',{includeAll=false,includeLegacy=false,extras=[]}={}){
  const catalog=opsTypeCatalog(domain,includeLegacy),groups=[...new Set(catalog.map(t=>t.group))];
  const select=(label)=>`<option value="${esc(label)}" ${label===selected?'selected':''}>${esc(label)}</option>`;
  const unknown=[...new Set(extras)].filter(label=>label&&!catalog.some(t=>t.label===label));
  return (includeAll?`<option value="" ${selected?'':'selected'}>전체 유형</option>`:'')+
    groups.map(group=>`<optgroup label="${esc(group)}">${catalog.filter(t=>t.group===group).map(t=>select(t.label)).join('')}</optgroup>`).join('')+
    (unknown.length?`<optgroup label="기존 기록 유형">${unknown.map(select).join('')}</optgroup>`:'');
}
