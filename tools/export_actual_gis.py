#!/usr/bin/env python3
"""Create a local UI copy of the supplied water GIS; never modify source files.

Run with /opt/homebrew/bin/python3 (GDAL Python bindings are required).
Only the explicitly permitted display properties are exported. This is a
coordinate conversion, not asset reconciliation or operational validation.
"""
from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
import json
import math
from pathlib import Path

from osgeo import gdal, ogr, osr


PROJECT = Path(__file__).resolve().parents[3]
PROTOTYPE = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "원천자료/GIS/WGS 84"
OUTPUT = PROTOTYPE / "assets"
EXPECTED_COUNTS = {
    "pipe": 2825, "connection": 207, "valve": 897, "hydrant": 691,
    "reservoir": 6, "leak": 11, "zone": 3,
}
LABELS = {
    "pipe": "관로", "connection": "연결관", "valve": "밸브",
    "hydrant": "소화전", "reservoir": "저수시설", "leak": "누수 이력",
    "zone": "급수구역",
}
ALLOWED_PROPERTIES = {
    "uid", "kind", "zone", "sourceLayer", "sourceFid", "material",
    "diameter", "repairStatus", "name",
}


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def kind_for(path):
    stem = path.stem.lower()
    for prefix, kind in (
        ("wconnectionpipe", "connection"), ("wpressurepipe", "pipe"),
        ("wvalve", "valve"), ("whydrant", "hydrant"),
        ("wreservoir", "reservoir"), ("wleak", "leak"), ("wzone", "zone"),
    ):
        if stem.startswith(prefix):
            return kind
    raise ValueError(f"Unrecognized source layer: {path}")


def zone_for(path):
    name = path.as_posix()
    if "Gadong" in name:
        return "Gadong"
    if "LambakA" in name:
        return "Lambak A"
    if "LambakB" in name:
        return "Lambak B"
    if "Lambak" in name:
        return "Lambak"
    raise ValueError(f"No source-file zone label: {path}")


def first_value(feature, names, available):
    for name in names:
        actual = available.get(name.lower())
        if actual is not None:
            value = feature.GetField(actual)
            if value is not None and value != "":
                return value, actual
    return None, None


def check_coordinates(value):
    if value and isinstance(value[0], (int, float)):
        assert len(value) >= 2
        assert all(isinstance(n, (int, float)) and math.isfinite(n) for n in value)
        assert -180 <= value[0] <= 180 and -90 <= value[1] <= 90
        return
    for child in value:
        check_coordinates(child)


def main():
    gdal.UseExceptions()
    source_paths = sorted(SOURCE.rglob("*.shp"))
    assert len(source_paths) == 20, f"Expected 20 source layers, found {len(source_paths)}"
    target = osr.SpatialReference()
    target.ImportFromEPSG(4326)
    target.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    features, layers, original_hashes = [], [], {}
    counts, geometry_counts, repair_counts = Counter(), Counter(), Counter()
    envelopes = []

    for path in source_paths:
        relative = path.relative_to(SOURCE)
        source_layer = relative.with_suffix("").as_posix()
        kind, zone = kind_for(path), zone_for(relative)
        for suffix in (".shp", ".shx", ".dbf", ".prj"):
            assert path.with_suffix(suffix).is_file(), f"Missing {suffix}: {path}"
        members = sorted(p for p in path.parent.iterdir()
                         if p.is_file() and p.name.startswith(path.stem + "."))
        member_hashes = {}
        for member in members:
            key = member.relative_to(SOURCE).as_posix()
            member_hashes[key] = digest(member)
            original_hashes[member] = member_hashes[key]

        dataset = ogr.Open(str(path), 0)
        assert dataset is not None, f"Cannot read {path}"
        layer = dataset.GetLayer()
        source_srs = layer.GetSpatialRef()
        assert source_srs is not None, f"Missing CRS: {path}"
        source_srs = source_srs.Clone()
        source_srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
        source_srs.AutoIdentifyEPSG()
        epsg = source_srs.GetAuthorityCode(None)
        assert epsg in ("3857", "4326"), f"Unexpected CRS EPSG:{epsg}: {path}"
        transformation = osr.CoordinateTransformation(source_srs, target)
        available = {field.GetName().lower(): field.GetName() for field in layer.schema}
        row_count, invalid_fids = 0, []
        selected_source_fields = {}

        for row in layer:
            fid = row.GetFID()
            geom = row.GetGeometryRef()
            assert geom is not None and not geom.IsEmpty(), f"Empty geometry: {source_layer}:{fid}"
            if not geom.IsValid():
                invalid_fids.append(fid)
            converted = geom.Clone()
            converted.Transform(transformation)
            geometry = json.loads(converted.ExportToJson())
            check_coordinates(geometry["coordinates"])
            envelopes.append(converted.GetEnvelope())
            properties = {
                "uid": f"{source_layer}:{fid}", "kind": kind, "zone": zone,
                "sourceLayer": source_layer, "sourceFid": fid,
            }
            for output_name, source_names in (
                ("material", ("Material", "pipemat_de")),
                ("diameter", ("NominalDia", "pipesize_d")),
            ):
                value, source_field = first_value(row, source_names, available)
                if source_field is not None:
                    properties[output_name] = value
                    selected_source_fields[output_name] = source_field
            if kind == "leak":
                value, source_field = first_value(row, ("RepairStat", "repairstat"), available)
                properties["repairStatus"] = value
                selected_source_fields["repairStatus"] = source_field
                repair_counts[str(value)] += 1
            # Only a permitted identifier is used in the display label, never
            # the source's address, description, inspector, or resident fields.
            identifier_names = ("ZoneID",) if kind == "zone" else ("OBJECTID",)
            identifier, _ = first_value(row, identifier_names, available)
            if identifier is None:
                identifier = fid
            properties["name"] = f"{LABELS[kind]} {zone} · {identifier}"
            assert set(properties) <= ALLOWED_PROPERTIES
            features.append({"type": "Feature", "properties": properties, "geometry": geometry})
            row_count += 1
            counts[kind] += 1
            geometry_counts[geometry["type"]] += 1

        assert row_count == layer.GetFeatureCount(), f"Count mismatch: {path}"
        layers.append({
            "sourceLayer": source_layer, "source_path": str(path.relative_to(PROJECT)),
            "source_count": row_count, "output_count": row_count, "kind": kind,
            "zone": zone, "source_crs": f"EPSG:{epsg}", "source_crs_name": source_srs.GetName(),
            "target_crs": "EPSG:4326", "source_geometry_type": ogr.GeometryTypeToName(layer.GetGeomType()),
            "invalid_source_fids": invalid_fids, "field_mapping": selected_source_fields,
            "source_file_sha256": member_hashes,
        })
        dataset = None

    assert dict(counts) == EXPECTED_COUNTS, f"Feature count mismatch: {counts}"
    assert len(features) == 4640
    assert len({f["properties"]["uid"] for f in features}) == len(features)
    assert dict(repair_counts) == {"Pending": 3, "Leak repaired": 8}, repair_counts
    for path, old_hash in original_hashes.items():
        assert digest(path) == old_hash, f"Source changed during conversion: {path}"
    bbox = [min(b[0] for b in envelopes), min(b[2] for b in envelopes),
            max(b[1] for b in envelopes), max(b[3] for b in envelopes)]
    collection = {"type": "FeatureCollection", "bbox": bbox, "features": features}
    payload = (json.dumps(collection, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")
    manifest = {
        "purpose": "로컬 한국어 화면 시안용 실제 제공 GIS의 좌표 변환 사본. 게시 또는 운영 검증 산출물이 아님.",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "generator": "tools/export_actual_gis.py", "gdal_version": gdal.VersionInfo("--version"),
        "source_directory": str(SOURCE.relative_to(PROJECT)),
        "source_layer_count": len(layers), "source_feature_count": 4640,
        "output_feature_count": len(features), "counts_by_kind": dict(counts),
        "counts_by_geometry": dict(geometry_counts), "repair_status_counts": dict(repair_counts),
        "target_crs": "EPSG:4326", "coordinate_order": "longitude, latitude",
        "bbox": bbox, "output_file": "actual-gis.json", "output_sha256": sha256(payload).hexdigest(),
        "exported_property_allowlist": sorted(ALLOWED_PROPERTIES),
        "source_files_unchanged_after_conversion": True,
        "coordinate_operations": "PRJ의 좌표계에서 EPSG:4326으로 변환만 수행. 위치 이동, 스냅, 단순화, 중복 삭제, 형상 보정 없음.",
        "notes": [
            "WGS 84라는 폴더명과 달리 누수 3개 레이어는 EPSG:4326, 나머지 17개는 EPSG:3857이다.",
            "zone은 원천 파일/폴더의 지역 라벨이며 공간 포함 또는 검증된 운영 소속을 뜻하지 않는다. Lambak 저수시설은 A/B로 임의 분할하지 않았다.",
            "급수구역 3개를 공식 계측 DMA로 확정하지 않았다. 원천 최신성과 현재 운영 가용성도 검증되지 않았다.",
            "누수 Pending 3건과 Leak repaired 8건은 원천 이력이다. 현재 사건 상태나 현재 진행 누수로 표시하지 않는다.",
            "중복 원천 식별자/도형과 구역 밖 자산을 그대로 보존했다. uid는 레이어 경로와 원천 FID 조합이다.",
            "material과 diameter는 허용한 원천 필드 값을 그대로 유지한다. 구경 단위와 코드 의미를 이번 변환으로 확정하지 않았다.",
            "주소, 주민/점검자/작업자 정보, 연락처, 비고, 사진 경로는 내보내지 않았다. 이름에는 종류·원천 지역 라벨·OBJECTID/ZoneID/FID만 사용했다.",
            "원천 SHP/SHX/DBF/PRJ를 읽기 전용으로 열었으며 관련 파일 해시가 변환 전후 동일한지 확인했다.",
        ],
        "layers": layers,
    }
    OUTPUT.mkdir(parents=True, exist_ok=True)
    (OUTPUT / "actual-gis.json").write_bytes(payload)
    (OUTPUT / "actual-gis-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps({"source_layers": len(layers), "features": len(features), "counts": dict(counts),
                      "sha256": manifest["output_sha256"], "bytes": len(payload), "bbox": bbox}, ensure_ascii=False))


if __name__ == "__main__":
    main()
