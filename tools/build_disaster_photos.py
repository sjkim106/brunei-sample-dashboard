#!/usr/bin/env python3
"""Combine reviewed PDF photo crops and verify files, sources and event links."""
from __future__ import annotations

import argparse
from collections import Counter
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import re

from PIL import Image
from pypdf import PdfReader

APP = Path(__file__).resolve().parents[1]
OUTPUT = APP / "assets/disaster-photos.json"
PARTS = ("wind", "landslide", "flood")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build():
    history_path = APP / "assets/disaster-history.json"
    history = json.loads(history_path.read_text())
    event_ids = {e["id"] for e in history["events"]}
    group_ids = {e["id"] for e in history["eventGroups"]}
    report_ids = {e["id"] for e in history["reports"]}
    source_lookup = {s["id"]: s for s in history["metadata"]["sources"]}
    photos, sources, excluded = [], [], []
    inputs = [{"file": "assets/disaster-history.json", "sha256": digest(history_path)}]
    for part in PARTS:
        path = APP / f"assets/disaster-photos-{part}.json"
        inputs.append({"file": str(path.relative_to(APP)), "sha256": digest(path)})
        data = json.loads(path.read_text())
        source_id = data["sourceId"]
        source = source_lookup[source_id]
        pdf = APP / f"assets/ndmc-documents/{source_id}.pdf"
        pdf_hash = digest(pdf)
        expected_hash = data.get("sourceSha256") or data.get("source", {}).get("sha256")
        require(pdf_hash == expected_hash == source["sha256"], f"{source_id}: PDF changed")
        reader = PdfReader(pdf)
        require(len(reader.pages) == source["pages"], f"{source_id}: page count changed")
        sources.append({"id": source_id, "title": source["title"], "src": str(pdf.relative_to(APP)), "sha256": pdf_hash, "pages": source["pages"], "photos": len(data["photos"]), "manifest": str(path.relative_to(APP))})
        for original in data["photos"]:
            p = deepcopy(original)
            label = p["id"]
            require(p["sourceId"] == source_id, f"{label}: source mismatch")
            p["sourcePages"] = sorted(set([p["page"], *p.get("sourcePages", []), *p.get("additionalSourcePages", [])]))
            require(all(isinstance(n, int) and 1 <= n <= source["pages"] for n in p["sourcePages"]), f"{label}: invalid page")
            require(p["context"] in ("event", "group", "reference"), f"{label}: invalid context")
            for key, allowed in (("eventIds", event_ids), ("groupIds", group_ids), ("reportIds", report_ids)):
                require(isinstance(p[key], list) and set(p[key]) <= allowed, f"{label}: orphan {key}")
            require(p["eventIds"] or p["groupIds"], f"{label}: no event or group")
            require(p["context"] != "event" or p["eventIds"], f"{label}: direct photo lacks event")
            require(bool(p.get("captionKo")) and bool(p.get("relationshipNote")), f"{label}: explanation missing")
            captured = p.get("capturedAt")
            precision = p.get("datePrecision")
            require((captured is None and precision is None) or (precision in ("day", "month") and re.fullmatch(r"\d{4}-\d{2}" + (r"-\d{2}" if precision == "day" else ""), captured)), f"{label}: invalid capture date")
            crop = p["crop"]
            require(crop["coordinateSystem"] == "pdf_points_top_left", f"{label}: unsupported crop")
            x0, y0, x1, y1 = crop["bbox"]
            page = reader.pages[p["page"] - 1]
            require(-1 <= x0 < x1 <= float(page.mediabox.width) + 1 and -1 <= y0 < y1 <= float(page.mediabox.height) + 1, f"{label}: crop outside page")
            for key, maximum in (("src", 1280), ("thumbnailSrc", 400)):
                image_path = (APP / p[key]).resolve()
                require(image_path.is_relative_to(APP / "assets/disaster-photos"), f"{label}: invalid file path")
                require(image_path.is_file(), f"{label}: missing {key}")
                with Image.open(image_path) as image:
                    require(image.format == "PNG" and max(image.size) <= maximum, f"{label}: image type/size")
                    if key == "src":
                        require(image.size == (p["width"], p["height"]), f"{label}: dimensions changed")
                    image.verify()
                hash_key = "sha256" if key == "src" else "thumbnailSha256"
                actual = digest(image_path)
                require(not p.get(hash_key) or p[hash_key] == actual, f"{label}: image changed")
                p[hash_key] = actual
            photos.append(p)
        excluded.extend({"sourceId": source_id, "detail": item} for item in data.get("excluded", []))
    require(len({p["id"] for p in photos}) == len(photos), "Duplicate photo ID")
    require(len({p["src"] for p in photos}) == len(photos), "Duplicate photo path")
    counts = {"photos": len(photos), "bySource": dict(Counter(p["sourceId"] for p in photos)), "byContext": dict(Counter(p["context"] for p in photos)), "eventsWithDirectPhotos": len({eid for p in photos if p["context"] == "event" for eid in p["eventIds"]}), "directReportLinks": sum(len(p["reportIds"]) for p in photos)}
    return {"metadata": {"version": "1.0.0", "builder": "tools/build_disaster_photos.py", "inputs": inputs, "sources": sources, "counts": counts,
        "coverage": {"NDMC-01": "강풍 현장 사진과 기상 참고 사진. 개별 신고번호 직접 연결 근거 없음.", "NDMC-03": "4회 발생·복구 사진과 장기 사례 참고·후속 회의 사진.", "NDMC-04": "2025년 홍수 현장·대응 사진과 다른 연도·장소 참고 사진을 구분.", "CFE-2022": "연혁 전사 구간 29~31쪽은 텍스트이며, 11개 발생 이력에 직접 연결할 사진 없음.", "NDMC-02": "산불 예방계획 자료는 발생 이력 사진 추출 대상에서 제외."},
        "limitations": ["사진 수는 재난 발생·신고·피해 수량이 아님.", "발생일·문서 작성일을 촬영일로 채우지 않음. 확인되지 않은 촬영일·장소는 null.", "원본 PDF의 사진 픽셀만 추출·자르기·축소. 생성·복원·좌표 추론 없음.", "문서의 관련 사진 연결은 정확한 피해 좌표나 개별 신고의 사진임을 뜻하지 않음.", "서로 다른 연도 사진, 날짜 충돌, 회차 불명 사진은 참고 관계로 보존."],
        "validation": {"passed": True, "sourceHashesChecked": True, "imageHashesChecked": True, "orphanLinks": 0}}, "photos": photos, "excluded": excluded}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build()
    content = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        require(OUTPUT.exists() and OUTPUT.read_text() == content, "Output missing or stale; run builder")
    else:
        OUTPUT.write_text(content)
    print(json.dumps({"checkOnly": args.check, **data["metadata"]["counts"], "passed": True}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
