#!/usr/bin/env python3
"""Build the prototype's Mukim layer from the preserved GADM 4.1 ADM2 source.

Uses only Python's standard library; does not modify or simplify geometry.
Run from any directory with `python3 tools/build_admin_mukims.py`.
"""

import hashlib
import json
import re
from collections import Counter
from pathlib import Path


PROJECT = Path(__file__).resolve().parents[3]
SOURCE_DIR = PROJECT / "원천자료/GIS/행정경계"
SOURCE_FILE = SOURCE_DIR / "gadm41_BRN_2.json"
MANIFEST_FILE = SOURCE_DIR / "admin-mukims-source.json"
OUTPUT_FILE = Path(__file__).resolve().parents[1] / "assets/admin-mukims.geojson"
DISTRICTS = {
    "Belait": "Belait",
    "BruneiandMuara": "Brunei-Muara",
    "Temburong": "Temburong",
    "Tutong": "Tutong",
}
EXPECTED_COUNTS = {"Belait": 8, "Brunei-Muara": 18, "Temburong": 5, "Tutong": 8}


def display_name(raw):
    """Restore spacing while preserving source spelling (e.g. Bukok)."""
    spaced = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", raw.replace("'", " "))
    return " ".join(spaced.split())


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def points(coords):
    if isinstance(coords[0], (int, float)):
        yield coords
    else:
        for child in coords:
            yield from points(child)


def build():
    raw = SOURCE_FILE.read_bytes()
    source = json.loads(raw)
    manifest = json.loads(MANIFEST_FILE.read_text())
    digest = hashlib.sha256(raw).hexdigest()
    assert digest == manifest["selected_source"]["sha256"], "Source hash mismatch"
    output = []
    for feature in source["features"]:
        props = feature["properties"]
        district = DISTRICTS[props["NAME_1"]]
        name = display_name(props["NAME_2"])
        geometry = feature["geometry"]
        assert geometry["type"] in ("Polygon", "MultiPolygon")
        xy = list(points(geometry["coordinates"]))
        assert all(113 < p[0] < 116 and 4 < p[1] < 6 for p in xy), "Unexpected bounds"
        aliases = [] if props["VARNAME_2"] == "NA" else [display_name(props["VARNAME_2"])]
        output.append({
            "type": "Feature",
            "properties": {
                "mukim_id": f"{slug(district)}/{slug(name)}",
                "name_en": name,
                "district_id": district,
                "boundary_year": None,
                "source": "GADM 4.1",
                "source_id": props["GID_2"],
                "source_name": props["NAME_2"],
                "source_parent_name": props["NAME_1"],
                "name_aliases": aliases,
                "admin_level": 2,
            },
            "bbox": [min(p[0] for p in xy), min(p[1] for p in xy),
                     max(p[0] for p in xy), max(p[1] for p in xy)],
            "geometry": geometry,
        })
    output.sort(key=lambda f: (f["properties"]["district_id"], f["properties"]["name_en"]))
    counts = Counter(f["properties"]["district_id"] for f in output)
    assert dict(counts) == EXPECTED_COUNTS, counts
    ids = [f["properties"]["mukim_id"] for f in output]
    assert len(set(ids)) == len(ids) == 39
    source_by_id = {f["properties"]["GID_2"]: f["geometry"] for f in source["features"]}
    assert all(f["geometry"] == source_by_id[f["properties"]["source_id"]] for f in output)
    result = {
        "type": "FeatureCollection",
        "metadata": {
            "source": "GADM 4.1 (gadm41_BRN_2.json)",
            "sourceUrl": manifest["selected_source"]["url"],
            "sourceLocalFile": str(SOURCE_FILE.relative_to(PROJECT)),
            "sourceSha256": digest,
            "retrievedAt": manifest["selected_source"]["retrievedAt"],
            "license": "https://gadm.org/license.html",
            "licenseSummary": "Academic/non-commercial use; redistribution or commercial use requires prior permission from GADM.",
            "attribution": "GADM (global administrative areas)",
            "boundaryYear": None,
            "boundaryYearNote": "The source does not identify the year represented by these boundaries. Version 4.1 is not a boundary year.",
            "coordinateOrder": "longitude, latitude",
            "crs": "EPSG:4326",
            "adminLevel": 2,
            "unitCount": len(output),
            "districtCounts": dict(counts),
            "geometryModified": False,
            "use": "무킴 단위 참고 행정경계. 재난 영향 범위·침수 범위가 아님.",
            "currentOperationalValidity": "브루나이 당국의 최신 공식 경계와 대조 전. 경계 기준연도 미제공.",
            "limitations": [
                "GADM 4.1 ADM2 has 39 units, including separate Gadong A and Gadong B polygons. This is not a claim that all boundaries are current.",
                "Source names retain their spelling, including Bukok and Pengkalan Batu; only spacing and Gadong quotes are normalized.",
                "Point-in-polygon assignments are GIS inferences against this reference layer, not authority-confirmed addresses.",
                "District and Mukim boundary geometries may have alignment differences at shared edges; preserve the ADM2 source parent district relationship.",
            ],
        },
        "features": output,
    }
    OUTPUT_FILE.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(json.dumps({"output": str(OUTPUT_FILE), "counts": dict(counts),
                      "total": len(output), "geometryModified": False}, ensure_ascii=False))


if __name__ == "__main__":
    build()
