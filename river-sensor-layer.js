'use strict';

// Illustrative sensor locations, snapped to OpenStreetMap river centerline nodes.
// These are map examples, not an inventory of installed monitoring equipment.
// Coordinates: https://www.openstreetmap.org/node/{sourceNode}
// Temburong nodes belong to https://www.openstreetmap.org/way/970307275.
// River names checked against https://waterwaymap.org/river/region/BN-Brunei/.
// Source: © OpenStreetMap contributors (ODbL), retrieved 2026-10-02.
const riverSensorExamples = Object.freeze([
  // Keep the first three legacy station IDs and indices for saved CCTV groups.
  {id:'ST-01',name:'투통 수위센서 A',river:'투통강',district:'Tutong',coords:[4.8030050,114.6644917],waterLevel:2.38,delta:.16,cameras:['CAM-01','CAM-02'],sourceNode:1694011581},
  {id:'ST-02',name:'투통 수위센서 B',river:'투통강',district:'Tutong',coords:[4.6956705,114.6776338],waterLevel:1.84,delta:.05,cameras:['CAM-03'],sourceNode:3548713467},
  {id:'ST-03',name:'브루나이 수위센서 A',river:'브루나이강',district:'Brunei-Muara',coords:[4.8854141,114.9448026],waterLevel:1.12,delta:-.03,sourceNode:5926890938},
  {id:'ST-04',name:'브루나이 수위센서 B',river:'브루나이강',district:'Brunei-Muara',coords:[4.8213915,114.8658634],waterLevel:1.46,delta:.04,sourceNode:5930455183},
  {id:'ST-05',name:'벨라잇 수위센서 A',river:'벨라잇강',district:'Belait',coords:[4.5847429,114.1854400],waterLevel:1.63,delta:.06,sourceNode:1694011181},
  {id:'ST-06',name:'벨라잇 수위센서 B',river:'벨라잇강',district:'Belait',coords:[4.4513907,114.3166509],waterLevel:2.06,delta:-.02,sourceNode:1694010909},
  {id:'ST-07',name:'템부롱 수위센서 A',river:'템부롱강',district:'Temburong',coords:[4.7070859,115.0734584],waterLevel:1.27,delta:.03,sourceNode:2186421616},
  {id:'ST-08',name:'템부롱 수위센서 B',river:'템부롱강',district:'Temburong',coords:[4.6117379,115.1094566],waterLevel:1.91,delta:-.01,sourceNode:1665900665}
].map(sensor => Object.freeze({
  ...sensor,
  coords:Object.freeze(sensor.coords),
  cameras:Object.freeze(sensor.cameras || []),
  baseline:2.8,
  observed_at:'2026-10-02T08:00:00+08:00',
  connection:'미연동',
  example:true
})));

function riverSensorEscape(value) {
  return String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
}

function riverSensorExampleSymbol() {
  return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true"><path d="M8 3v13M8 4h5M8 8h3M8 12h5M3 17c2-2 4 2 6 0s4 2 6 0 4 2 6 0M3 21c2-2 4 2 6 0s4 2 6 0 4 2 6 0"/></svg>';
}

function riverSensorObservedLabel(sensor) {
  return sensor.observed_at.slice(0,16).replace('T',' ')+' BNT';
}

function riverSensorExampleIcon(selected = false) {
  return L.divIcon({
    className:'river-sensor-icon'+(selected?' is-selected':''),
    html:'<span class="river-sensor-symbol" aria-hidden="true">'+riverSensorExampleSymbol()+'</span>',
    iconSize:[24,24],
    iconAnchor:[12,12],
    tooltipAnchor:[0,-15],
    popupAnchor:[0,-15]
  });
}

function riverSensorExamplePopup(sensor) {
  const safe = riverSensorEscape;
  const observed = sensor.observed_at.slice(0,16).replace('T',' ');
  return `<section class="river-sensor-card" aria-label="${safe(sensor.name)} 상세">
    <div class="river-sensor-card-heading"><span class="river-sensor-example-badge">예시 데이터</span><span class="river-sensor-id">${safe(sensor.id)}</span></div>
    <h3>${safe(sensor.name)}</h3>
    <dl class="river-sensor-facts">
      <div><dt>하천</dt><dd>${safe(sensor.river)}</dd></div>
      <div><dt>수위</dt><dd class="river-sensor-level">${sensor.waterLevel.toFixed(2)} <span>m</span></dd></div>
      <div><dt>관측 시각</dt><dd><time datetime="${safe(sensor.observed_at)}">${safe(observed)}</time><span class="river-sensor-timezone"> BNT</span></dd></div>
      <div><dt>연결 상태</dt><dd>${safe(sensor.connection)}</dd></div>
    </dl>
    <p class="river-sensor-note">위치·수위 예시 · 실제 관측 미연동</p>
  </section>`;
}

// Leaflet 1.4-compatible, also used by the Windy child frame. The caller can
// toggle this group with addTo/removeLayer without rebuilding the weather map.
function mountRiverSensorExamples(map, {visible = true, selectedId = null} = {}) {
  if (map._riverSensorLayer && map.hasLayer(map._riverSensorLayer)) {
    map.removeLayer(map._riverSensorLayer);
  }
  const pane = map.getPane('riverSensors') || map.createPane('riverSensors');
  pane.style.zIndex = '665';
  const group = L.layerGroup();
  group._selectedId = selectedId;
  group._sensorMarkers = {};

  function updateSelection(marker) {
    const selected = group._selectedId === marker._riverSensor.id;
    marker.setZIndexOffset(selected ? 800 : 0);
    const element = marker.getElement();
    if (!element) return;
    element.classList.toggle('is-selected', selected);
    element.setAttribute('aria-pressed', String(selected));
  }

  riverSensorExamples.forEach(sensor => {
    const accessibleName = `${sensor.name} · ${sensor.river} · 수위 ${sensor.waterLevel.toFixed(2)} m · 예시 데이터`;
    const marker = L.marker(sensor.coords, {
      pane:'riverSensors',
      icon:riverSensorExampleIcon(sensor.id === selectedId),
      title:accessibleName,
      alt:accessibleName,
      keyboard:true,
      riseOnHover:true,
      bubblingMouseEvents:false
    });
    marker._riverSensor = sensor;
    group._sensorMarkers[sensor.id] = marker;
    marker.bindTooltip(`<strong>${riverSensorEscape(sensor.name)}</strong><span>${riverSensorEscape(sensor.river)} · ${sensor.waterLevel.toFixed(2)} m</span><small>예시 데이터</small>`, {
      className:'river-sensor-tooltip',
      direction:'top',
      opacity:1
    });
    marker.bindPopup(riverSensorExamplePopup(sensor), {
      className:'river-sensor-popup',
      minWidth:236,
      maxWidth:270,
      autoPanPadding:[24,24]
    });
    marker.on('popupopen', () => {
      group._selectedId = sensor.id;
      group.eachLayer(updateSelection);
      marker.closeTooltip();
    });
    marker.on('add', () => {
      const element = marker.getElement();
      if (!element) return;
      element.setAttribute('role','button');
      element.setAttribute('aria-label',accessibleName);
      updateSelection(marker);
      // Leaflet handles Enter. Space and focus tooltips complete button behavior.
      if (!element._riverSensorKeyboardBound) {
        element._riverSensorKeyboardBound = true;
        L.DomEvent.on(element,'keydown', event => {
          if (event.key !== ' ' && event.keyCode !== 32) return;
          L.DomEvent.stop(event);
          marker.openPopup();
        });
        L.DomEvent.on(element,'focus', () => { if (!marker.isPopupOpen()) marker.openTooltip(); });
        L.DomEvent.on(element,'blur', () => marker.closeTooltip());
      }
    });
    marker.addTo(group);
  });
  map._riverSensorLayer = group;
  if (visible) group.addTo(map);
  return group;
}
