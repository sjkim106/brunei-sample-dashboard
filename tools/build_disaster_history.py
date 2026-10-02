#!/usr/bin/env python3
"""Build a reproducible dashboard dataset from the reviewed NDMC transcription.

No original report, source transcription, or GIS layer is changed. Coordinates
remain explicitly labelled administrative or place references; this builder does
not infer an incident coordinate from a facility or a district representative.
"""

from __future__ import annotations

import argparse
from collections import Counter
from copy import deepcopy
import hashlib
import json
from pathlib import Path
from history_place_resolver import resolve_place
import re


APP = Path(__file__).resolve().parents[1]
ASSETS = APP / "assets"
INPUT_NAMES = (
    "ndmc-history.json",
    "ndmc-location-candidates.json",
    "admin-mukims.geojson",
    "ndmc-wind-reports.json",
    "additional-disaster-history.json",
    "historical-place-references.json",
)
OUTPUT = ASSETS / "disaster-history.json"
HAZARD_CODES = {"강풍": "strong_wind", "홍수": "flood", "산사태": "landslide"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def normalized_name(value):
    return re.sub(r"[^a-z0-9]", "", str(value or "").lower())


def find_mukim(name, district, features):
    key = normalized_name(name)
    matches = []
    for feature in features:
        props = feature["properties"]
        names = [props["name_en"], props.get("source_name"), *props.get("name_aliases", [])]
        if props["district_id"] == district and key and key in map(normalized_name, names):
            matches.append(props)
    return matches[0] if len(matches) == 1 else None


def resolve_mukim(location, references, features):
    """Prefer a named report Mukim; do not infer from a reference coordinate."""
    report_names = re.findall(r"\bMukim\s+([A-Za-z][A-Za-z '\-]*)(?=[.,;\n]|$)", location.get("note", ""))
    if report_names:
        matched = [find_mukim(name, location["district"], features) for name in report_names]
        if all(matched) and len({item["mukim_id"] for item in matched}) == 1:
            return matched[0], "report"
        return None, None

    candidates = []
    for reference in references:
        if reference.get("district") != location["district"]:
            continue
        check = reference.get("mukimCheck", {})
        if reference.get("confidence") == "review" or "conflict" in check.get("status", ""):
            return None, None
        name = reference.get("sourceProperties", {}).get("MUKIM_NAME")
        if not name:
            continue
        matched = find_mukim(name, location["district"], features)
        if not matched:
            return None, None
        candidates.append(matched)
    if candidates and len({item["mukim_id"] for item in candidates}) == 1:
        return candidates[0], "gis_reference"
    return None, None


def normalize_location(location, event, candidates, features):
    references = deepcopy([
        candidate for candidate in candidates
        if location["id"] in candidate.get("locationIds", [])
        and candidate.get("eventId") == event["id"]
    ])
    mukim, basis = resolve_mukim(location, references, features)
    page = location.get("page")
    pages = sorted(set((location.get("sourcePages") or []) + ([page] if page is not None else [])))
    district_reference = None
    if location.get("lat") is not None or location.get("lng") is not None:
        require(location.get("locationKind") == "district_display", "Unexpected incident-coordinate claim")
        require(location.get("lat") is not None and location.get("lng") is not None, "Incomplete district point")
        district_reference = {
            "lat": location["lat"],
            "lng": location["lng"],
            "basis": location.get("locationBasis"),
            "sourceUrl": location.get("locationSourceUrl"),
            "geometryIsIncidentLocation": False,
        }
    return {
        "id": location["id"],
        "eventId": event["id"],
        "sourceId": event["sourceId"],
        "name": location["name"],
        "district": location["district"],
        "kind": location["locationKind"],
        "sourcePage": page,
        "sourcePages": pages,
        "impacts": deepcopy(location.get("impacts", [])),
        "note": location.get("note", ""),
        "locationBasis": location.get("locationBasis"),
        "precision": location.get("precision"),
        "mukimId": mukim["mukim_id"] if mukim else None,
        "mukimName": mukim["name_en"] if mukim else None,
        "mukimBasis": basis,
        "references": references,
        "districtReference": district_reference,
    }


def normalize_any(location, event, candidates, features):
    row = normalize_location(location, event, candidates, features)
    row.update(locationKind=row["kind"], page=row["sourcePage"], reportedDistrict=location.get("district"))
    match = resolve_place(row["name"].split(" · ")[0], row["district"]) if row["kind"] not in ("road", "district_display") else {"references":[],"note":"도로·행정구는 지명 참조점 자동 연결 대상에서 제외."}
    if row["kind"] != "district_display":
        if not row["references"]:
            row["references"] = match["references"]
        if not row["mukimId"]:
            for key in ("mukimId", "mukimName", "mukimBasis"):
                row[key] = match.get(key)
        if not row["district"] and match.get("district"):
            row["district"] = match["district"]
            row["districtBasis"] = "gis_reference"
        else:
            row["districtBasis"] = "report" if row["district"] else "unknown"
        row["matchingNote"] = match.get("note")
    for reference in row["references"]:
        reference["locationIds"] = [row["id"]]
        reference["eventId"] = event["id"]
    return row


def validate(data, wind_input, additional):
    events, reports, locations = data["events"], data["reports"], data["locations"]
    ids = {e["id"] for e in events}
    require(len(events) == len(ids) == 17, "Expected 17 distinct occurrence/episode records")
    require(Counter(e["hazardCode"] for e in events) == Counter(flood=10, landslide=4, wildfire=2, strong_wind=1), "Occurrence types changed")
    require(len(reports) == 82 and [r["reportNumber"] for r in reports] == list(range(1, 83)), "Wind report numbering must be 1–82")
    require(Counter(r["incidentTypeCode"] for r in reports) == Counter(fallen_tree=63, roof_damage=18, garage_collapse=1), "Wind type totals disagree")
    require(Counter(r["district"] for r in reports) == Counter({"Brunei-Muara":68,"Tutong":11,"Belait":2,"Temburong":1}), "Wind district totals disagree")
    require({r["reportNumber"] for r in reports if r["outcomeCode"] == "no_trace_found"} == {35,63}, "No-trace reports must stay distinct from confirmed damage")
    require(reports[-1]["completedAt"].startswith("2024-08-30T23:01"), "Row-level completion time lost")
    for result, original in zip(reports, wind_input["reports"]):
        require(all(result[key] == value for key, value in original.items()), "Original report field changed")
    require(len({l["id"] for l in locations}) == len(locations), "Duplicate location record")
    require(all(l["eventId"] in ids for l in locations), "Orphan location")
    require(all(r["eventId"] in ids for r in reports), "Orphan report")
    require(all(e["parentId"] in {g["id"] for g in data["eventGroups"]} for e in events if e.get("parentId")), "Orphan recurrence")
    require(all(e["status"] == "종결 미확인" for e in events), "Occurrence closure not evidenced")
    for l in locations:
        require("lat" not in l and "lng" not in l, "Reference must not become incident coordinate")
        require(all(r.get("geometryIsIncidentLocation") is False for r in l["references"]), "Incident-coordinate claim")
    flood_locations = [l for l in locations if l["eventId"] == "NDMC-HIST-FLOOD-20250122" and l["kind"] == "village"]
    require(len(flood_locations) == 8, "Eight affected villages expected")
    require(sum(m["value"] for l in flood_locations for m in l["impacts"] if m["label"] == "침수 피해 주택") == 198, "2025 flood houses changed")
    require(len(data["preventionPlans"]) == 1 and all(e["recordKind"] == "historical_event" for e in events), "Plan counted as occurrence")
    return {"passed":True,"events":len(events),"reports":len(reports),"types":dict(Counter(e["hazardCode"] for e in events)),"locations":len(locations),"eventActions":sum(len(e["actions"]) for e in events),"reportTreatmentRecords":len(reports),"referenceLinkedReports":sum(bool(r["references"]) for r in reports),"exactIncidentCoordinates":0}


def build():
    raw = {name: (ASSETS / name).read_bytes() for name in INPUT_NAMES}
    history = json.loads(raw["ndmc-history.json"])
    candidate_data = json.loads(raw["ndmc-location-candidates.json"])
    mukims = json.loads(raw["admin-mukims.geojson"])
    wind_input = json.loads(raw["ndmc-wind-reports.json"])
    additional = json.loads(raw["additional-disaster-history.json"])
    candidates, features = candidate_data["candidates"], mukims["features"]
    original_events = history["events"]
    events, groups, plans, locations = [], [], [], []
    inputs = [*original_events, *additional["events"]]
    for original in inputs:
        event = deepcopy(original)
        event.setdefault("hazardCode", HAZARD_CODES.get(event["type"], "wildfire_prevention"))
        event.setdefault("parentId", None)
        event.setdefault("dateBasis", event.get("dateNote") or "원문에 기재된 발생·보고 기간. 실제 종결일 미확인.")
        event["dateBasis"] = event["dateBasis"].replace("dateEnd는", "기록 기간의 끝은")
        event.setdefault("sourcePages", [event.get("sourcePage",1)])
        event.setdefault("qualityNotes", [])
        # Keep the original transcription intact; the current derived dataset now
        # links separately reviewed photo crops in disaster-photos.json.
        if event["id"] == "NDMC-HIST-WIND-20240830":
            event["qualityNotes"] = [note.replace("원문 개별 주택번호·주소·주민 식별정보와 사진은 공개용 데이터에 전사하지 않았다.", "개별 주택번호·주소·주민 식별정보는 공개용 데이터에서 제외했다. 사진은 별도 사진 목록에 출처와 연결 근거를 보존하며, 개별 신고번호와는 확정 연결하지 않았다.") if isinstance(note, str) else note for note in event["qualityNotes"]]
        if event["id"] == "NDMC-HIST-FLOOD-20250122":
            event["qualityNotes"] = [note.replace("12~15쪽의 2023년 사진과 32쪽의 2024년 화재 피해자 거주 사례는 이번 홍수 피해로 집계하지 않았다.", "12~14쪽의 2023년 사진, 날짜 표기가 충돌하는 15쪽 사진, 32쪽의 2024년 화재 피해자 거주 사례는 이번 홍수 피해로 집계하지 않았다. 사진은 별도 목록에서 현장·대응과 과거·관련 참고를 구분한다.") if isinstance(note, str) else note for note in event["qualityNotes"]]
        if event.get("dateNote"):
            event["qualityNotes"] = [*event["qualityNotes"],event["dateNote"]]
        rows = [normalize_any(l, event, candidates, features) for l in event.get("locations", [])]
        event["locations"] = rows
        event["locationIds"] = [l["id"] for l in rows]
        event["reportedDistricts"] = deepcopy(event.get("districts", []))
        event["districts"] = sorted(set(event.get("districts", [])) | {l["district"] for l in rows if l["district"]})
        event["status"] = "종결 미확인"
        if event["recordKind"] == "mitigation_plan":
            plans.append(event)
        elif event["id"] == "NDMC-HIST-LANDSLIDE-BELIMBING":
            event["recordKind"] = "historical_group"
            event["qualityNotes"].append("장기 사례의 연결용 관리 기록. 4개의 발생 이력이 통계에 포함되며 이 상위 기록은 중복 집계하지 않음.")
            group_detail = next(g for g in additional["groups"] if g["id"] == event["id"])
            event["followUps"] = deepcopy(group_detail["followUps"])
            event["eventIds"] = group_detail["eventIds"]
            event["lastReviewedAt"] = group_detail["lastReviewedAt"]
            groups.append(event)
        else:
            events.append(event)
            locations.extend(rows)
    reports = deepcopy(wind_input["reports"])
    wind = next(e for e in events if e["id"] == "NDMC-HIST-WIND-20240830")
    for report in reports:
        original = {"id":report["id"]+"-LOC", "name":report["placeName"], "district":report["district"], "locationKind":"report_place", "page":report["sourcePage"], "sourcePages":[report["sourcePage"]], "impacts":[], "note":report["damageSummary"], "precision":"unlocated"}
        row = normalize_any(original, wind, candidates, features)
        row["reportId"] = report["id"]
        locations.append(row)
        wind["locations"].append(row)
        wind["locationIds"].append(row["id"])
        report.update(locationId=row["id"],mukimId=row["mukimId"],mukimName=row["mukimName"],mukimBasis=row["mukimBasis"],references=deepcopy(row["references"]),matchingNote=row.get("matchingNote"))
    wind["reportIds"] = [r["id"] for r in reports]
    wind["sourcePages"] = sorted(set(wind["sourcePages"]) | {r["sourcePage"] for r in reports})
    # Previous coverage described an aggregate-only transcription. Preserve that file,
    # but use explicit new coverage for this rebuilt dataset.
    sources = {s["id"]:deepcopy(s) for s in history["sources"]}
    for source in additional["metadata"]["sources"]:
        sources[source["id"]] = deepcopy(source)
    events.sort(key=lambda e:(e["dateStart"],e["id"]), reverse=True)
    data = {"metadata":{
        "version":"2.0.0","builder":"tools/build_disaster_history.py",
        "description":"제공 NDMC 보고서의 발생·재발 및 개별 신고, CFE 2022 핸드북의 재난 연혁을 연결한 이력.",
        "inputs":[{"file":"assets/"+n,"sha256":hashlib.sha256(b).hexdigest()} for n,b in raw.items()],
        "sources":list(sources.values()),
        "aggregationRules":["발생 이력 17건과 강풍 신고 82건은 다른 단위. 합산하지 않음.","Belimbing 4차례 발생은 각각 날짜 근거로 구분하고 상위 장기 사례는 제외.","CFE의 복합 재난은 원문 사례 하나를 주 유형으로 집계. 동반 산사태는 secondaryHazards에 보존.","지역 행은 보고서·신고별 관계이며 고유 지명 수가 아님.","신고 처리 완료 시각은 재난 종결일이 아님. 현장 흔적 미발견 2건도 접수 이력에 포함.","산불 예방계획은 실제 산불 발생 2건과 별도로 관리."],
        "limitations":["제공 문서에 실린 범위이며 국가 전체 재난의 완전한 원장이나 현재 경보가 아님.","월만 알려진 날짜를 임의의 일자로 채우지 않음.","GIS 지명 참조점·구 경계는 실제 피해점·피해범위가 아님.","약/초과 등 수량 한정어와 원문 상충 기록을 보존."],
        "coverage":{"ndmcWindIndividualReports":"12–24쪽, 신고번호1–82 전체","handbook":"실제 2022-08판,29–31쪽11사례","belimbing":"원문 발생 연혁4회,상위사례 별도","flood2025":"8마을198동·11도로,개별주택원장아님"}
    },"events":events,"reports":reports,"locations":locations,"eventGroups":groups,"preventionPlans":plans}
    audit=validate(data,wind_input,additional)
    data["metadata"]["counts"]={**audit,"eventGroups":len(groups),"preventionPlans":len(plans),"sourcesForOccurrences":len({e["sourceId"] for e in events})}
    data["metadata"]["counts"].pop("passed",None)
    data["metadata"]["validation"]={"passed":True}
    return data,audit


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    data,audit=build()
    content=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    if args.check:
        require(OUTPUT.exists() and OUTPUT.read_text()==content,'Output missing or stale; run builder')
    else:
        OUTPUT.write_text(content)
    print(json.dumps({"output":str(OUTPUT),"checkOnly":args.check,**audit},ensure_ascii=False,indent=2))

if __name__=='__main__':
    main()
