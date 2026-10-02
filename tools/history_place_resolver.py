#!/usr/bin/env python3
"""Offline, conservative place references for historical disaster records.

API: ``from history_place_resolver import resolve_place`` then
``resolve_place('Kg. Rambai', 'Tutong')``. The return value contains optional
Mukim/district assignments and a list of explicitly NON-incident reference
points. A missing district may be inferred only from a single exact-name match
across the local index, and is returned as ``districtBasis='gis_reference'``.
No fuzzy, substring, road-to-village, address or person-name matching is used.

The checked-in JSON is sufficient to use the API (Python standard library).
``python3 tools/history_place_resolver.py --build --check`` rebuilds its GEOP
index using GDAL and runs checks; ``--check`` validates the existing index.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from copy import deepcopy
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re
import unicodedata

APP = Path(__file__).resolve().parents[1]
ROOT = APP.parents[1]
ASSETS = APP / 'assets'
OUTPUT = ASSETS / 'historical-place-references.json'
DISTRICT_CODES = {'BM': 'Brunei-Muara', 'TU': 'Tutong', 'BE': 'Belait', 'TE': 'Temburong', 'TM': 'Temburong'}
LAYERS = {'build_BM': 'Brunei-Muara', 'BUILD_TUT': 'Tutong', 'BUILD_BEL': 'Belait', 'build_temb': 'Temburong'}
PUBLIC_TYPES = {'Sekolah Kerajaan', 'Masjid', 'Surau', 'Balai Polis', 'Balai Bomba',
                'Klinik Kerajaan', 'Hospital', 'Dewan Serbaguna', 'Bangunan Kerajaan', 'Pos Polis'}
PUBLIC_FIELDS = ('BUILDING_N', 'BUILD__TYP', 'KG_NAME', 'MUKIM_NAME', 'DISTRICT')


def normalize_place(name):
    """Spelling-format normalization only; preserve substantive words/numbers."""
    text = unicodedata.normalize('NFKC', str(name or '')).casefold().strip()
    text = re.sub(r'^(?:kampung|kampong|kg\.?)(?:\s+)', '', text)
    text = re.sub(r'\bsg\.?\s+', 'sungai ', text)
    text = re.sub(r'[^a-z0-9]+', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()


def normalize_mukim(name):
    return re.sub(r'[^a-z0-9]', '', re.sub(r'^\s*mukim\s+', '', str(name or '').casefold()))


def district_name(district):
    if not district or district in ('전체', '미확인', 'Unknown'):
        return None
    key = re.sub(r'[^a-z]', '', str(district).casefold())
    return {re.sub(r'[^a-z]', '', x.casefold()): x for x in LAYERS.values()}.get(key)


@lru_cache(maxsize=1)
def _index():
    return json.loads(OUTPUT.read_text())


def resolve_place(name, district=None):
    """Return safe administrative evidence/place references, never event coords.

    Existing reviewed candidates retain their confidence and conflicts. A GEOP
    exact village-name match is only ``plausible`` even when administrative
    attributes and spatial containment agree. Ambiguous names yield no point.
    Caller-supplied names are not copied to output, avoiding address leakage.
    """
    wanted = normalize_place(name)
    requested = district_name(district)
    empty = {'mukimId': None, 'mukimName': None, 'mukimBasis': None,
             'district': requested, 'districtBasis': 'report' if requested else None,
             'references': [], 'note': '제공 GIS에서 유일하고 일관된 지명 참조를 확인하지 못함.'}
    if not wanted:
        return empty
    # A wrong/unrecognized explicit district must never silently expand search.
    if district and not requested:
        empty['note'] = '원문 구 이름을 표준 행정구역과 대조하지 못해 자동 연결하지 않음.'
        return empty
    rows = [x for x in _index()['places'] if wanted in x['nameKeys']
            and (requested is None or x['district'] == requested)]
    if len(rows) != 1:
        if len(rows) > 1:
            empty['note'] = '동일 지명이 여러 행정구역 또는 시설에 있어 자동 연결하지 않음.'
        return empty
    match = rows[0]
    if match.get('ambiguous'):
        empty['note'] = match['note']
        return empty
    result = deepcopy(empty)
    result.update({k: deepcopy(match.get(k)) for k in ('mukimId', 'mukimName', 'mukimBasis', 'references', 'note')})
    result['district'] = match['district']
    result['districtBasis'] = 'report' if requested else 'gis_reference'
    if not requested:
        result['note'] += ' 원문 구가 비어 있어 로컬 GIS의 유일 지명 일치로 구를 추정함.'
    return result


def build():
    # GDAL is intentionally optional for users of resolve_place().
    from osgeo import ogr, osr
    ogr.UseExceptions()
    osr.UseExceptions()
    target = osr.SpatialReference()
    target.ImportFromEPSG(4326)
    target.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    mukim_data = json.loads((ASSETS / 'admin-mukims.geojson').read_text())
    district_data = json.loads((ASSETS / 'ndmc-districts.geojson').read_text())
    candidate_data = json.loads((ASSETS / 'ndmc-location-candidates.json').read_text())
    mukims = []
    for f in mukim_data['features']:
        props = f['properties']
        mukims.append((props, ogr.CreateGeometryFromJson(json.dumps(f['geometry']))))
    districts = {f['properties']['district_id']: ogr.CreateGeometryFromJson(json.dumps(f['geometry']))
                 for f in district_data['features']}
    sources = []
    groups = defaultdict(list)
    rejected = Counter()
    for layer_name, file_district in LAYERS.items():
        path = ROOT / '원천자료' / 'GIS' / 'GEOP' / (layer_name + '.shp')
        ds = ogr.Open(str(path))
        layer = ds.GetLayer()
        source_srs = layer.GetSpatialRef().Clone()
        source_srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
        transform = osr.CoordinateTransformation(source_srs, target)
        source_files = []
        for ext in ('.shp', '.dbf', '.prj', '.shx'):
            p = path.with_suffix(ext)
            source_files.append({'path': str(p.relative_to(ROOT)), 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()})
        sources.append({'id': 'GEOP-' + layer_name, 'featureCount': layer.GetFeatureCount(),
                        'sourceCrs': source_srs.GetAuthorityCode(None), 'files': source_files})
        for feature in layer:
            props = {k: str(feature.GetField(k) or '').strip() for k in PUBLIC_FIELDS}
            if props['BUILD__TYP'] not in PUBLIC_TYPES:
                rejected['not_allowlisted_public_facility'] += 1
                continue
            village = normalize_place(props['KG_NAME'])
            if not village or re.match(r'^(jalan|jln|simpang|spg|lot|no|rumah)\b', village):
                rejected['missing_or_address_like_village'] += 1
                continue
            district = DISTRICT_CODES.get(props['DISTRICT'])
            if district != file_district:
                rejected['district_attribute_file_conflict'] += 1
                continue
            rawgeom = feature.GetGeometryRef()
            if not rawgeom or rawgeom.IsEmpty():
                rejected['missing_geometry'] += 1
                continue
            geom = rawgeom.Clone()
            try:
                geom.Transform(transform)
                point = geom.PointOnSurface()
            except RuntimeError:
                rejected['invalid_geometry'] += 1
                continue
            if not districts[district].Intersects(point):
                rejected['outside_attribute_district'] += 1
                continue
            matched = []
            for mp, mg in mukims:
                keys = [mp['name_en'], mp.get('source_name'), *mp.get('name_aliases', [])]
                if mp['district_id'] == district and normalize_mukim(props['MUKIM_NAME']) in map(normalize_mukim, keys):
                    matched.append((mp, mg))
            mukim = matched[0][0] if len(matched) == 1 else None
            mukim_inside = len(matched) == 1 and bool(matched[0][1].Intersects(point))
            ref = {
                'candidateId': f'GEOP-REF-{layer_name}-{feature.GetFID()}',
                'name': props['KG_NAME'], 'matchedPlaceName': props['KG_NAME'],
                'lat': point.GetY(), 'lng': point.GetX(), 'district': district,
                'confidence': 'plausible' if mukim_inside else 'review',
                'geometryIsIncidentLocation': False, 'geometryIsVillageBoundary': False,
                'geometryRole': 'public_facility_reference_point', 'precision': 'facility_reference',
                'sourceDataset': 'GEOP-' + layer_name,
                'sourcePath': str(path.relative_to(ROOT)), 'sourceFeatureId': feature.GetFID(),
                'sourceProperties': props,
                'basis': '제공 GEOP의 같은 구·동일 마을명 공공시설 도형 내부점. 재난·피해 시설 위치를 뜻하지 않음.',
                'evidence': {
                    'nameMatch': 'exact_after_prefix_and_punctuation_normalization',
                    'districtAttributeAndFileMatch': True, 'pointInDistrict': True,
                    'mukimAttribute': props['MUKIM_NAME'], 'mukimBoundaryMatch': bool(mukim_inside),
                    'boundarySource': 'GADM 4.1', 'sourceCrs': source_srs.GetAuthorityCode(None),
                    'targetCrs': 'EPSG:4326', 'pointMethod': 'OGR PointOnSurface',
                },
            }
            groups[(district, village)].append((ref, mukim if mukim_inside else None))
    places = {}
    for (district, key), items in groups.items():
        mukim_ids = {m['mukim_id'] if m else None for _, m in items}
        # A conflicting administration invalidates the automatic group, even if
        # one feature happens to look consistent. Curated evidence may override.
        ambiguous = len(mukim_ids) != 1 or None in mukim_ids
        ref, mukim = sorted(items, key=lambda x: (x[0]['sourceProperties']['BUILD__TYP'] != 'Masjid', x[0]['candidateId']))[0]
        row = {
            'name': ref['name'], 'nameKeys': [key], 'district': district,
            'mukimId': mukim['mukim_id'] if mukim and not ambiguous else None,
            'mukimName': mukim['name_en'] if mukim and not ambiguous else None,
            'mukimBasis': 'gis_reference' if mukim and not ambiguous else None,
            'references': [ref] if not ambiguous else [], 'ambiguous': ambiguous,
            'note': ('동일 마을명 시설의 Mukim 속성 또는 행정경계가 불일치하여 자동 연결하지 않음.'
                     if ambiguous else '마을명·구·Mukim 속성과 경계가 일치하는 공공시설 참조점. 실제 재난 발생점이나 피해 시설이 아님.'),
            'matchingPublicFeatures': len(items),
        }
        places[(district, key)] = row
    # Existing reviewed candidates retain evidence and caution, not confidence
    # upgrades. All are already public place/facility references.
    for candidate in candidate_data['candidates']:
        district = candidate['district']
        name = candidate.get('reportedName') or candidate['name']
        key = normalize_place(name)
        ref = deepcopy(candidate)
        ref['geometryIsIncidentLocation'] = False
        review = ref.get('confidence') == 'review' or ref.get('mukimCheck', {}).get('status') == 'conflict'
        mukim = None
        # A former report-specific Mukim is not new evidence for another report.
        # In generic use only consistent GIS attributes establish a Mukim.
        if not review:
            name_mukim = ref.get('sourceProperties', {}).get('MUKIM_NAME')
            matches = [p for p, _ in mukims if p['district_id'] == district and normalize_mukim(name_mukim)
                       in map(normalize_mukim, [p['name_en'], p.get('source_name'), *p.get('name_aliases', [])])]
            if len(matches) == 1:
                mukim = matches[0]
        places[(district, key)] = {
            'name': name, 'nameKeys': sorted({normalize_place(v) for v in [name, ref.get('matchedPlaceName'), ref.get('name')] if v}),
            'district': district, 'mukimId': mukim['mukim_id'] if mukim else None,
            'mukimName': mukim['name_en'] if mukim else None, 'mukimBasis': 'gis_reference' if mukim else None,
            'references': [ref], 'ambiguous': False,
            'note': '기존 지명 검토자료의 참조점과 검토 등급을 재사용. 실제 피해 좌표가 아님.' + (' Mukim 또는 위치 정확도 검토가 남아 있음.' if review else ''),
            'reviewedCandidate': True,
        }
    data = {
        'metadata': {
            'version': '1.0.0', 'geometryIsIncidentLocation': False,
            'purpose': '기존 로컬 GIS로 과거 재난의 일반화 지명을 찾는 참조 원장',
            'normalization': 'Kg./Kampong/Kampung 접두어, Sg./Sungai 약어, 대소문자와 구두점만 정규화; 유사도·부분 문자열 매칭 없음',
            'sources': sources,
            'reviewedCandidateSource': 'assets/ndmc-location-candidates.json',
            'boundarySources': ['assets/admin-mukims.geojson', 'assets/ndmc-districts.geojson'],
            'notUsed': {'dataset': '원천자료/GIS/WGS 84', 'reason': '수도 자산·누수 주소는 재난 지명원장이 아니므로 재난 참조점으로 전용하지 않음.'},
            'rejectedPublicFeatureReasons': dict(rejected),
            'placeCount': len(places), 'resolvablePlaceCount': sum(not x['ambiguous'] for x in places.values()),
        },
        'places': sorted(places.values(), key=lambda x: (x['district'], x['nameKeys'][0])),
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    _index.cache_clear()
    return data


def check():
    data = _index()
    assert all(ref['geometryIsIncidentLocation'] is False for p in data['places'] for ref in p['references'])
    assert all('BUILD_ADDR' not in r.get('sourceProperties', {}) for p in data['places'] for r in p['references'])
    assert normalize_place('Kg. Rambai') == normalize_place('Kampong Rambai') == 'rambai'
    assert normalize_place('Sg. Mau') == normalize_place('Sungai Mau')
    assert resolve_place('Kg. Rambai', 'Tutong')['mukimId'] == 'tutong/rambai'
    assert resolve_place('Kg. Rambai', 'Brunei-Muara')['references'] == []
    assert resolve_place('Jalan Rambai', 'Tutong')['references'] == []
    assert resolve_place('No. 123, Simpang 5, Kg. Rambai', 'Tutong')['references'] == []
    assert resolve_place('Rambal', 'Tutong')['references'] == []
    assert resolve_place('Rambai', 'NOT-A-DISTRICT')['references'] == []
    ukong = resolve_place('Ukong', 'Tutong')
    assert ukong['mukimId'] is None and ukong['references'][0]['confidence'] == 'review'
    assert resolve_place('Belimbing', 'Brunei-Muara')['references']
    for p in data['places']:
        result = resolve_place(p['nameKeys'][0], p['district'])
        if p['ambiguous']:
            assert not result['references'], p['name']
        for ref in result['references']:
            assert ref['district'] == p['district']
            assert 4 <= ref['lat'] <= 5.1 and 114 <= ref['lng'] <= 115.4
    return {'validation': 'passed', 'places': len(data['places']),
            'resolvablePlaces': sum(not p['ambiguous'] for p in data['places']),
            'incidentCoordinates': 0}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--name')
    parser.add_argument('--district')
    args = parser.parse_args()
    if args.build:
        build()
    if args.check:
        print(json.dumps(check(), ensure_ascii=False))
    if args.name:
        print(json.dumps(resolve_place(args.name, args.district), ensure_ascii=False, indent=2))
    if not (args.build or args.check or args.name):
        parser.print_help()
