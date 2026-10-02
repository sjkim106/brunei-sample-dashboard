#!/usr/bin/env python3
"""Extract the 82 individually numbered calls in NDMC-01, pages 12–24.

The reviewed page text is a private local input. Public output contains only
village/road/public-facility place descriptions, without house/lot numbers,
vehicle registrations, or residents' identities. It is not an incident geocoder.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re

APP = Path(__file__).resolve().parents[1]
PROJECT = APP.parents[1]
INPUT = PROJECT / "설계자료/NDMC/전사근거/NDMC_01_페이지텍스트.json"
OUTPUT = APP / "assets/ndmc-wind-reports.json"
EVENT_ID = "NDMC-HIST-WIND-20240830"
REPORT_DATE = "2024-08-30"
SOURCE_REPORTED_AT = "2024-08-30T22:40+08:00"
EXPECTED_PDF_SHA256 = "b4abd240531d43f7d60fffe8ded465091800638f55d9edbb7e4d618f22823507"
TYPES = {
    "Pokok Tumbang": ("fallen_tree", "나무 전도"),
    "Atap Terbang": ("roof_damage", "지붕 피해"),
    "Garaj Roboh": ("garage_collapse", "차고 붕괴"),
}
DISTRICTS = {"Brunei Muara": "Brunei-Muara", "Tutong": "Tutong", "Belait": "Belait", "Temburon g": "Temburong"}
UNITS = (
    "Unit Operasi Wanita", "Bandar Seri Begawan", "Pengkalan Batu", "Lambak Kanan",
    "Sungai Kebun", "Bukit Beruang", "Sungai Liang", "Pelancaran", "Jerudong",
    "Rimba", "Muara", "Berakas", "Tutong", "Tutuong", "Beribi", "Lamunin", "Mentiri", "Labi", "Rataie",
)
# Public place descriptions reviewed against each Alamat cell. Numbered private
# addresses are deliberately absent. Similar locations remain distinct calls.
PUBLIC_PLACES = {
    1: "Kampong Tungku",
    2: "Kampong Tanjong Bunut · Masjid Ar Rahman 인근",
    3: "Kampong Salar · Hua Ho 인근",
    4: "Masjid UBD 뒤편",
    5: "Masjid Serusop 인근",
    6: "Kampong Penanjong · Jalan Tanah Burok",
    7: "Beribi",
    8: "Kampong Setia B",
    9: "Kampong Jaya Bakti Perpindahan Berakas · Jalan Surapit",
    10: "Kampong Tamoi Tengah",
    11: "Kiulap Mall 맞은편",
    12: "Kampong Padnunok",
    13: "Lumut · Sekolah Rendah Sungai Tali 인근",
    14: "Jalan Binglu · 쓰레기 집하장 인근",
    15: "JPMC 진입 경비실 인근",
    16: "Jalan Serambangun",
    17: "Kampong Bukit Udal",
    18: "Kampong Rimba · Jalan 60",
    19: "Kampong Pengkalan Sibabau",
    20: "Labi · Jalan Tenajur",
    21: "Jalan Kedutaan Malaysia 방향",
    22: "Muara · Jalan Maharajalela",
    23: "Kampong Jerudong",
    24: "Lebuhraya Rimba · Sultan Flight 방향",
    25: "Kampong Semabat · Jalan Utama",
    26: "Kampong Tanjung Maya · Jalan Sebakit Bawah",
    27: "Kampong Birau · Jalan Kuala Abang",
    28: "Universiti Brunei Darussalam 방향 고속도로",
    29: "Jalan Kecil Lingga",
    30: "Kampong Lambak Kiri · Jalan Pasir Berakas",
    31: "Kampong Limau Manis · Jalan Kuala Lurah",
    32: "Jalan Gadong",
    33: "Kampong Setia A",
    34: "Kampong Belimbing · Jalan Subok",
    35: "Kampong Masin · Jalan Kecil Masin",
    36: "Kampong Saba Laut",
    37: "Sungai Akar 회전교차로 · Mentiri 방향",
    38: "Band Tree Mabohai",
    39: "Kampong Menglait",
    40: "STKRJ Kampong Tanah Jambu · Jalan Sedaman Barat",
    41: "Sengkurong · Jalan Sungai Tampoi",
    42: "Kampong Terunjing Baru · Jalan Terunjing Baru",
    43: "Sekolah Menengah Sayidina Hassan",
    44: "Jalan Manggis 2",
    45: "Kampong Pengkalan Gadong",
    46: "Kampong Sungai Tilong",
    47: "RPN Kampong Rimba · Jalan 99",
    48: "Jalan Mata-Mata",
    49: "Kampong Rimba · Jalan 82",
    50: "Kampong Perpindahan Lambak Kanan · Jalan 17",
    51: "Kampong Kasat",
    52: "Kampong Mentiri",
    53: "Pantai Jerudong 진입로 전방",
    54: "Jalan Kecil Tanjong Nangka",
    55: "Kampong Bolkiah B",
    56: "Kampong Delima Dua",
    57: "Kampong Birau · Jalan Kecil",
    58: "Sekolah Rendah Katimahar",
    59: "Kampong Sengkurong · Jalan Sungai Tampoi",
    60: "EVYD Campus Jerudong",
    61: "Kampong Tanjong Maya",
    62: "Sekolah Ugama Jalan Bedil 맞은편",
    63: "Beribi · Jalan E Kerajaan",
    64: "Kampong Lambak Kanan",
    65: "Jalan Commonwealth · Kementerian Kewangan",
    66: "Kampong Sungai Pandan",
    67: "Kampong Tungku",
    68: "Kampong Perpindahan Mentiri · Jalan C",
    69: "Kampong Bukit Udal · Jalan Bengungus",
    70: "Kampong Luagan Duduk",
    71: "Kampong Beribi",
    72: "Kampong Pandai Besi B",
    73: "Kampong Perpindahan Lambak Kanan · Jalan 77",
    74: "Kampong Pengiran Bendahara Lama",
    75: "Kampong Sungai Tilong",
    76: "Gadong · UNISSA",
    77: "Kampong Sungai Tilong",
    78: "Jalan Dewan Majlis · Kementerian Sumber-Sumber Utama dan Pelancongan",
    79: "Kampong Terunjing Baru",
    80: "STKRJ Kampong Lambak Kiri",
    81: "Kampong Bebatik Kulapis",
    82: "Kampong Petani · Bangunan Berjaya Kompleks",
}
DAMAGE_TRANSLATIONS = {
    "Sebahagian jalanraya": "도로 일부 영향",
    "Keseluruhan jalanraya": "도로 전체 영향",
    "Sebahagian atap dapur rumah": "주택 부엌 지붕 일부 영향",
    "6 keping atap zink dan spandik serta ditutupi 1 nos kanvas": "아연·스판딕 지붕판 6장 영향",
    "15 keping atap jenis spandik dibahagian dapur dan bilik tidur telah diterbangkan": "부엌·침실 스판딕 지붕판 15장 날아감",
    "Memasang semula atap rumah dibahagian dapur dan menutupi dengan 1 nos kanvas": "주택 부엌 지붕 영향",
    "10 keping atap jenis spandik di bhg bilik tidur dan ditutupi dengan 2 nos kanvas": "침실 스판딕 지붕판 10장 영향",
    "Kabel Elektrik": "전력 케이블 영향",
    "Sebahagian atap rumah": "주택 지붕 일부 영향",
    "Sebahagian jalanraya dan kabel elektrik": "도로 일부 및 전력 케이블 영향",
    "3 keping atap zink dibhg bilik tidur dan ditutupi 1 nos kanvas": "침실 아연 지붕판 3장 영향",
    "Tidak ada tanda-tanda pokok tumbang": "나무 전도 흔적 없음",
    "8 keping atap jenis spandik di bhg Bilik Tidur": "침실 스판딕 지붕판 8장 영향",
    "Sebahagian garaj": "차고 일부 영향",
    "2 keping atap spandik dibhg atap rumah dan ditutupi 1 nos kanvas": "주택 스판딕 지붕판 2장 영향",
    "Terkena garaj": "차고 영향",
    "Sebahagian pagar Sekolah": "학교 울타리 일부 영향",
    "11 keping atap garaj": "차고 지붕판 11장 영향",
    "Telahpun diusahakan oleh orang ramai sebelum bomba sampai": "피해자산 상세 미기재",
    "21 Keping atap jenis spandik": "스판딕 지붕판 21장 영향",
    "Pagar Sekolah": "학교 울타리 영향",
    "8 keping atap jenis spandik": "스판딕 지붕판 8장 영향",
    "3 keping atap zink dibhg beranda": "베란다 아연 지붕판 3장 영향",
    "Satu keping atap dan dipasang semula": "지붕판 1장 영향",
    "1 keping atap spandik": "스판딕 지붕판 1장 영향",
    "4 keping atap zink di bhg dapur": "부엌 아연 지붕판 4장 영향",
    "3 keping atap jenis zink dibhg bilik tidur": "침실 아연 지붕판 3장 영향",
    "Kawasan letak kereta": "주차장 영향",
    "": "피해자산 상세 미기재",
}
# Vehicle-identifying source descriptions are not copied to public JSON or code.
DAMAGE_OVERRIDES = {
    2: "도로 일부 및 차량 영향", 5: "도로 전체 및 차량 2대 영향",
    6: "도로 일부 및 차량 영향", 11: "도로 전체 및 차량 영향", 30: "차고 일부 및 차량 영향",
    63: "현장 흔적 없음",
}
ACTION_OVERRIDES = {
    8: "피해 지붕에 방수포 1장 설치가 기록됨.",
    17: "주택 부엌 지붕을 다시 설치하고 방수포 1장으로 덮은 것으로 기록됨.",
    19: "피해 지붕에 방수포 2장 설치가 기록됨.",
    33: "침실 지붕에 방수포 1장 설치가 기록됨.",
    35: "현장에서 나무 전도 흔적을 찾지 못한 것으로 기록됨.",
    40: "주민이 처리한 것으로 기록됨.",
    41: "피해 지붕에 방수포 1장 설치가 기록됨.",
    44: "주민이 처리한 것으로 기록됨.",
    46: "JKR이 처리한 것으로 기록됨.",
    47: "소방 인력이 필요하지 않은 것으로 기록됨.",
    52: "지붕이 너무 높고 위험하다고 기록됨. 실제 수리 완료 여부는 미기재.",
    53: "소방대 도착 전에 주민이 처리한 것으로 기록됨.",
    57: "주민이 처리한 것으로 기록됨.",
    63: "현장에서 신고 내용의 흔적을 찾지 못한 것으로 기록됨.",
    67: "민간 계약자가 방수포를 설치한 것으로 기록됨.",
    68: "지붕판 1장을 다시 설치한 것으로 기록됨.",
    73: "주민이 처리한 것으로 기록됨.",
    79: "주민이 처리한 것으로 기록됨.",
}
EXPECTED_ACTION_PHRASES = {
    8: "ditutupi 1 nos kanvas", 17: "Memasang semula", 19: "2 nos kanvas",
    33: "ditutupi 1 nos kanvas", 35: "Tidak ada tanda-tanda pokok tumbang",
    40: "Telah diusahakan oleh orang awam", 41: "ditutupi 1 nos kanvas",
    44: "Diusahakan oleh orang awam", 46: "Diusahakan oleh pihak JKR",
    47: "Anggota bomba tidak diperlukan", 52: "Atap terlalu tinggi dan membahayakan",
    53: "sebelum bomba sampai", 57: "Diusahakan oleh orang awam", 63: "Tidak ada tanda-tanda",
    67: "Dipasang kanvas oleh kontrak swasta", 68: "dipasang semula",
    73: "Diusahakan oleh orang awam", 79: "Diusahakan oleh orang awam",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def iso_time(hhmm):
    value = f"{REPORT_DATE}T{hhmm[:2]}:{hhmm[2:]}+08:00"
    datetime.fromisoformat(value)  # Reject invalid hour/minute extraction.
    return value


def extract_page(page):
    text = page["text"]
    starts = list(re.finditer(r"(?m)^(\d+)\s+(\d{4})\s+hrs\s+(Pokok|Atap|Garaj)", text))
    for index, start in enumerate(starts):
        end = starts[index + 1].start() if index + 1 < len(starts) else len(text)
        row = re.sub(r"\s+", " ", text[start.start():end]).strip()
        header = re.match(r"(\d+) (\d{4}) hrs (Pokok Tumbang|Atap Terbang|Garaj Roboh) (Brunei Muara|Tutong|Belait|Temburon g) ", row)
        require(header is not None, f"Unrecognized header on page {page['page']}, table row {index + 1}")
        number = int(header[1])
        completion = re.search(r"(?i)selesai jam (\d{4}) hrs", row)
        require(completion is not None, f"Missing completion evidence for call {number}")
        before_completion = row[header.end():completion.start()].strip()
        address_and_unit = re.split(r"(?i)\b(?:Telah diusahakan|Diusahakan oleh|Anggota bomba|Atap terlalu|Tidak ada tanda|Dipasang kanvas)", before_completion)[0].strip()
        units = [unit for unit in UNITS if address_and_unit.endswith(" " + unit)]
        require(len(units) == 1, f"Ambiguous dispatch unit for call {number}")
        damage_raw = row[completion.end():].strip()
        if number in DAMAGE_OVERRIDES:
            damage = DAMAGE_OVERRIDES[number]
        else:
            require(damage_raw in DAMAGE_TRANSLATIONS, f"Unreviewed asset phrase for call {number}")
            damage = DAMAGE_TRANSLATIONS[damage_raw]
        if number in EXPECTED_ACTION_PHRASES:
            require(EXPECTED_ACTION_PHRASES[number].lower() in row.lower(), f"Action evidence changed for call {number}")
        reported_at, completed_at = iso_time(header[2]), iso_time(completion[1])
        require(completed_at >= reported_at, f"Completion predates call {number}")
        notes = []
        if number in (35, 63):
            notes.append("신고는 접수되었지만 현장 흔적 없음으로 기록되어 확정 피해 건수로 취급하지 않음.")
        if completed_at > SOURCE_REPORTED_AT:
            notes.append("행의 완료 시각이 표지·집계 기준 22:40보다 늦음. 원문 표의 23:01을 보존하며 집계시각에 맞춰 변경하지 않음.")
        if number == 69:
            notes.append("원문 신고 유형은 지붕 피해이지만 피해자산 열은 도로 일부로 기록됨. 불일치를 임의 수정하지 않음.")
        if number == 82:
            notes.append("출동대 원문 표기 Tutuong을 보존. 다른 행의 Tutong과 동일 기관인지 별도 확인 필요.")
        yield {
            "id": f"NDMC-WIND-20240830-R{number:03d}",
            "eventId": EVENT_ID,
            "reportNumber": number,
            "hazardCode": "strong_wind",
            "incidentTypeCode": TYPES[header[3]][0],
            "incidentType": TYPES[header[3]][1],
            "reportedAt": reported_at,
            "reportedAtPrecision": "minute",
            "completedAt": completed_at,
            "completedAtPrecision": "minute",
            "completionEvidence": f"원문 Status 열에 ‘Selesai jam {completion[1]} hrs’로 기록됨. 해당 신고 처리 기록이며 재난 전체 종결 여부를 뜻하지 않음.",
            "district": DISTRICTS[header[4]],
            "placeName": PUBLIC_PLACES[number],
            "placePrecision": "village_road_or_public_facility",
            "dispatchUnits": units,
            "outcome": ACTION_OVERRIDES.get(number, "신고표에 처리 완료 시각이 기록됨. 구체적인 현장 조치 내용은 미기재."),
            "outcomeCode": "no_trace_found" if number in (35, 63) else "response_recorded",
            "damageSummary": damage,
            "sourceId": "NDMC-01",
            "sourcePage": page["page"],
            "sourceRow": number,
            "sourcePageRow": index + 1,
            "sourceReportedAt": SOURCE_REPORTED_AT,
            "notes": notes,
        }


def build():
    raw = INPUT.read_bytes()
    data = json.loads(raw)
    require(data["sha256"] == EXPECTED_PDF_SHA256, "Source PDF changed; review extraction before rebuilding")
    pdf = PROJECT / data["source"]
    require(hashlib.sha256(pdf.read_bytes()).hexdigest() == EXPECTED_PDF_SHA256, "Original PDF hash mismatch")
    reports = [row for page in data["pages"] if 12 <= page["page"] <= 24 for row in extract_page(page)]
    require([row["reportNumber"] for row in reports] == list(range(1, 83)), "Calls must be numbered 1–82 exactly once")
    counts = {
        "reports": len(reports),
        "byIncidentType": dict(Counter(row["incidentTypeCode"] for row in reports)),
        "byDistrict": dict(Counter(row["district"] for row in reports)),
        "completionTimeRecorded": sum(bool(row["completedAt"]) for row in reports),
        "noTraceFound": sum(row["outcomeCode"] == "no_trace_found" for row in reports),
        "completionAfterSourceReportedAt": sum(row["completedAt"] > SOURCE_REPORTED_AT for row in reports),
        "exactIncidentCoordinates": 0,
    }
    require(counts["byIncidentType"] == {"fallen_tree": 63, "roof_damage": 18, "garage_collapse": 1}, "Types disagree with the report summary")
    require(counts["byDistrict"] == {"Brunei-Muara": 68, "Tutong": 11, "Belait": 2, "Temburong": 1}, "Districts disagree with the report summary")
    require(counts["completionTimeRecorded"] == 82, "All source rows contain completion times")
    require(counts["noTraceFound"] == 2, "No-trace findings must remain distinct")
    require(reports[81]["completedAt"] == "2024-08-30T23:01+08:00", "Last completion time was altered")
    require(all(not re.search(r"\b(?:No\.?|Lot|Spg|Simpang)\s*\d", row["placeName"], re.I) for row in reports), "Private address number in public place description")
    require(all("lat" not in row and "lng" not in row and "status" not in row for row in reports), "Do not invent coordinates or disaster closure status")
    public_text = re.sub(r"\s+", "", json.dumps(reports, ensure_ascii=False)).lower()
    for page in data["pages"]:
        if 12 <= page["page"] <= 24:
            for registration in re.findall(r"berdaftar\s+([A-Z]+\s*\d+)", page["text"], re.I):
                require(re.sub(r"\s+", "", registration).lower() not in public_text, "Vehicle registration leaked into output")
    require(INPUT.read_bytes() == raw, "Input changed during extraction")
    return {
        "metadata": {
            "version": "1.0.0",
            "builder": "tools/extract_wind_reports.py",
            "recordKind": "historical_call_report",
            "eventId": EVENT_ID,
            "title": "2024년 8월 30일 강풍 개별 신고·대응 기록",
            "sources": [
                {"id": "NDMC-01", "file": data["source"], "sha256": data["sha256"], "pages": list(range(12, 25)),
                 "title": "LAPORAN PANGGILAN ANGIN KENCANG", "agency": "Jabatan Bomba dan Penyelamat"},
                {"file": str(INPUT.relative_to(PROJECT)), "sha256": hashlib.sha256(raw).hexdigest(), "kind": "private_reviewed_page_text"},
            ],
            "sourceReportedAt": SOURCE_REPORTED_AT,
            "timezone": "Asia/Brunei",
            "counts": counts,
            "fieldBasis": {
                "reportedAt": "Jam Panggilan 열의 현지 신고 시각. 발생 시각과 동일하다고 단정하지 않음.",
                "completedAt": "Status 열 Selesai jam에 기록된 현지 시각. 피해 복구 완료나 재난 종결 상태로 변환하지 않음.",
                "placeName": "Alamat에서 마을·도로·공공시설 수준만 보존. 원문 주택번호·세부 번지·필지번호는 제외.",
                "dispatchUnits": "Balai Bertindak 열을 원문 명칭으로 보존.",
                "damageSummary": "Aset Terjejas 열의 한글 요약. 차량번호·주민명 등 개인식별정보 제외.",
                "sourceRow": "원문 Bil 번호(1–82). sourcePageRow는 해당 PDF 페이지 내 행 번호.",
            },
            "aggregationRules": [
                "82개는 원문에 개별 번호가 있는 신고 기록이며 독립 재난 82회나 확정 피해 82건을 의미하지 않음.",
                "유형별 63/18/1과 구별 68/11/2/1은 같은 신고의 서로 다른 집계. 두 합계를 더하지 않음.",
                "같은 지명의 서로 다른 신고번호는 유지. 지역 목록·사진 캡션을 새 신고로 추가하지 않음.",
                "35·63번은 흔적 없음이라는 현장 결과를 유지하고 확정 피해로 집계하지 않음.",
                "표지 22:40 집계와 상세표 82번의 23:01 완료 시각은 서로 다른 기록시각으로 보존.",
            ],
            "validation": {
                "status": "passed", "continuousReportNumbers": True, "uniqueIds": True,
                "summaryDistrictsAndTypesMatch": True, "allTimesParsed": True,
                "publicPlaceDescriptionsReviewed": True,
                "pdfPagesVisuallyReviewed": list(range(12, 25)),
                "vehicleRegistrationsRemoved": True,
                "sourcePdfUnmodified": True,
            },
        },
        "reports": reports,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check reproducibility without changing the output")
    args = parser.parse_args()
    dataset = build()
    text = json.dumps(dataset, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        require(OUTPUT.exists() and OUTPUT.read_text(encoding="utf-8") == text, "Output missing or stale; run extractor")
    else:
        OUTPUT.write_text(text, encoding="utf-8")
    print(json.dumps({"file": str(OUTPUT), "checkOnly": args.check, **dataset["metadata"]["counts"],
                      "validation": dataset["metadata"]["validation"]["status"]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
