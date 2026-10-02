'use strict';

const waterFacilitySymbolsV2 = {
  valve: '<path d="M2 13h3m14 0h3M5 8l7 5-7 5V8Zm14 0-7 5 7 5V8ZM12 13V4M9 4h6" />',
  connection: '<path d="M9 4h6v9h6v6H3v-6h6V4ZM9 7h6M6 13v6m12-6v6" />',
  hydrant: '<path d="M8 8V7a4 4 0 0 1 8 0v1M7 8h10M8 8v12h8V8M8 11H4v5h4m8-5h4v5h-4M6 21h12M12 1v2" /><circle cx="12" cy="13" r="1.5" />',
  reservoir: '<ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v13c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 13c2-2 4 2 6 0s4 2 6 0 3 0 4 0" />',
};

// The map and legend share the same symbols so each facility is recognizable.
function waterFacilitySymbolV2(kind) {
  const symbol = waterFacilitySymbolsV2[kind];
  return symbol ? `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">${symbol}</svg>` : '';
}

// Markers retain their supplied GIS display location. The enclosing Leaflet
// marker supplies keyboard interaction and the accessible facility name.
function waterFacilityIconV2(kind, selected = false) {
  const type = Object.prototype.hasOwnProperty.call(waterFacilitySymbolsV2, kind) ? kind : 'connection';
  return L.divIcon({
    className: `w2-facility-icon w2-facility-icon--${type}${selected ? ' is-selected' : ''}`,
    html: `<span class="w2-facility-symbol" aria-hidden="true">${waterFacilitySymbolV2(type)}</span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    tooltipAnchor: [0, -15],
    popupAnchor: [0, -14]
  });
}
