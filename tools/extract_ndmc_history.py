#!/usr/bin/env python3
"""Rebuild the reviewed NDMC history dataset and district display geometry.

Run with /opt/homebrew/bin/python3 (GDAL bindings).
The semantic records below are a human-reviewed transcription, not automated
incident extraction. Original PDFs and GADM source geometry are read-only.
Page text and page renders used during review live in 설계자료/NDMC/전사근거.
"""
from collections import Counter
from hashlib import sha256
import json
import math
from pathlib import Path

from osgeo import ogr

ROOT = Path(__file__).resolve().parents[3]
ASSETS = Path(__file__).resolve().parents[1] / "assets"
EVIDENCE = ROOT / "설계자료/NDMC/전사근거"
GADM_PATH = ROOT / "dev/brunei-sample-dashboard/data/admin_district.geojson"
GADM_URL = "https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_BRN_1.json"
DISTRICT_KO = {"Brunei-Muara": "브루나이무아라", "Tutong": "투통", "Belait": "벨라잇", "Temburong": "템부롱"}
VISUAL_PAGES = {1: [2, 3, 4], 2: [4, 7, 24, 25, 43], 3: [4, 5, 6, 27, 29], 4: [11, 22, 28, 30, 31]}


def metric(label, value, unit, page, note=None):
    out = {"label": label, "value": value, "unit": unit, "page": page}
    if note:
        out["note"] = note
    return out


def impact(label, value, unit):
    return {"label": label, "value": value, "unit": unit}


def action(text, page):
    return {"text": text, "page": page}


def unlocated(ident, name, district, page, impacts=None, note="", location_kind="place"):
    return {"id": ident, "name": name, "district": district, "lat": None, "lng": None,
            "precision": "unlocated", "locationKind": location_kind,
            "locationBasis": "원문 지명만 전사. 검증된 좌표가 없어 지도 점을 생성하지 않음.",
            "page": page, "impacts": impacts or [], "note": note}


def validate_coordinates(coords):
    if isinstance(coords[0], (int, float)):
        assert len(coords) >= 2 and all(math.isfinite(n) for n in coords)
        assert -180 <= coords[0] <= 180 and -90 <= coords[1] <= 90
    else:
        for child in coords:
            validate_coordinates(child)


def main():
    ogr.UseExceptions()
    ASSETS.mkdir(exist_ok=True)
    EVIDENCE.mkdir(exist_ok=True)
    inventory = json.loads((ROOT / "설계자료/NDMC/자료목록.json").read_text())
    source_titles = {
        1: "2024년 8월 30일 강풍 상황보고", 2: "산불 완충구역과 방화선 예방계획 회의자료",
        3: "Belimbing 산사태 장기 사례 회의자료", 4: "2025년 1~2월 Tutong 홍수 상황보고",
        5: "Disaster Management Act 제공 판본", 6: "DMSPF 정책 프레임워크", 7: "NaSOP 운영절차 참고",
    }
    source_kinds = {1: "incident_report", 2: "mitigation_plan", 3: "case_review", 4: "incident_report",
                    5: "legal_reference", 6: "policy_reference", 7: "procedure_reference"}
    sources = []
    for row in inventory:
        p = ROOT / row["file"]
        digest = sha256(p.read_bytes()).hexdigest()
        assert digest == row["sha256"], f"Original source changed: {p}"
        source = {"id": f"NDMC-{row['id']:02d}", "title": source_titles[row["id"]],
                  "file": row["file"], "pages": row["pages"], "sha256": digest,
                  "kind": source_kinds[row["id"]]}
        if row["id"] == 3:
            source.update({"file": "restricted:NDMC-03", "fileRestricted": True,
                           "fileNote": "원본 파일명에 주택 상세주소가 포함되어 공개 데이터에서는 생략. 로컬 설계자료/NDMC/자료목록.json의 id3에서 원본 확인."})
        sources.append(source)

    original_gadm_bytes = GADM_PATH.read_bytes()
    districts = json.loads(original_gadm_bytes)
    assert len(districts["features"]) == 4
    points = {}
    for feature in districts["features"]:
        validate_coordinates(feature["geometry"]["coordinates"])
        geom = ogr.CreateGeometryFromJson(json.dumps(feature["geometry"]))
        assert geom.IsValid() and not geom.IsEmpty()
        pt = geom.PointOnSurface()
        assert geom.Contains(pt), "Representative point must be inside the district"
        ident = feature["properties"]["district_id"]
        assert ident in DISTRICT_KO
        points[ident] = {"lat": pt.GetY(), "lng": pt.GetX()}
    # Preserve the original district geometries exactly; add provenance only.
    districts["metadata"].update({
        "sourceUrl": GADM_URL, "sourceLocalFile": str(GADM_PATH.relative_to(ROOT)),
        "sourceSha256": sha256(original_gadm_bytes).hexdigest(),
        "coordinateOrder": "longitude, latitude", "crs": "EPSG:4326",
        "use": "구 단위 참고 행정경계. 재난 영향 범위·침수 범위가 아님.",
        "currentOperationalValidity": "운영용 최신성 미검증",
        "geometryModified": False,
    })
    (ASSETS / "ndmc-districts.geojson").write_text(json.dumps(districts, ensure_ascii=False, separators=(",", ":")) + "\n")

    def district_point(ident, district, page, impacts=None, note=""):
        return {"id": ident, "name": DISTRICT_KO[district] + " 구 대표점", "district": district,
                **points[district], "precision": "district", "locationKind": "district_display",
                "locationBasis": "기존 GADM 4.1 ADM1 경계의 OGR PointOnSurface로 계산한 내부 대표점. 실제 사건·피해 좌표가 아님.",
                "locationSourceUrl": GADM_URL, "page": page, "impacts": impacts or [],
                "note": note or "구 안에서 사건이 보고되었다는 문서 범위만 표시. 구 전체가 피해지역이라는 뜻이 아님."}

    wind = {
        "id": "NDMC-HIST-WIND-20240830", "sourceId": "NDMC-01",
        "title": "2024년 8월 30일 전국 강풍", "titleOriginal": "LAPORAN SITUASI KES KEJADIAN ANGIN KENCANG",
        "type": "강풍", "recordKind": "historical_event", "dateStart": "2024-08-30", "dateEnd": "2024-08-30",
        "dateBasis": "표지·요약의 사건일과 2024-08-30 22:40 보고 기준. 일부 상세 페이지는 이후 갱신 표기가 있어 집계와 분리.",
        "districts": ["Brunei-Muara", "Tutong", "Belait", "Temburong"],
        "summary": "4개 구에서 강풍 관련 신고 82건이 집계된 과거 상황보고다. 나무 전도·지붕 피해·차고 붕괴 신고와 기관별 조치를 기록했다. 현재 경보나 고유 피해 건물 수가 아니다.",
        "metrics": [metric("전체 신고", 82, "건", 3, "4개 구 합계와 피해유형 합계는 같은 82건의 서로 다른 분류이며 서로 더하지 않음."),
                    metric("나무 전도 신고", 63, "건", 2), metric("지붕 피해 신고", 18, "건", 2), metric("차고 붕괴 신고", 1, "건", 2),
                    metric("보고된 부상", 1, "명", 2, "보고 기준시각의 기록. 개인정보는 제외."), metric("보고된 사망", 0, "명", 2),
                    metric("공항 관측소 최고 풍속", 72, "km/h", 2, "원문 72 km/sj, 13:09 기록. 사건 당시 특정 관측소 값이며 실시간·전국 대표 풍속이 아님.")],
        "actions": [action("BDMD: 기상 주의정보와 대국민 예방 안내를 지속 제공한 것으로 보고.", 4),
                    action("Jabatan Bomba dan Penyelamat: 지붕 피해 주택에 방수포 설치, 도로를 막은 나무 제거.", 4),
                    action("Radio Televisyen Brunei: 도로 영향과 주의사항 방송.", 4),
                    action("Jabatan Perkhidmatan Elektrik: 전력 복구, 쓰러진 가로등과 손상 가공선 교체 작업.", 4),
                    action("Pasukan Polis Diraja Brunei: 나무 전도 영향 도로 통제.", 4),
                    action("JAPEM: 피해 주민 필요 평가에 따른 지원.", 4),
                    action("Temburong 전력 공급 중단 안내에 병원·Sumbiling 및 Batang Duri 정수시설 등이 언급됨. 원문상 복구 진행 기록이며 현재 가용상태가 아님.", 44)],
        "qualityNotes": ["82는 신고 건수이며 고유 사건·주택·지도 좌표의 수와 같지 않다.",
                         "10쪽은 2024-08-31 08:41 갱신 문구가 있으나 표지와 3쪽 합계는 2024-08-30 22:40 기준이다. 서로 다른 시점의 상세목록을 합산하지 않았다.",
                         "31쪽은 Kg Ayer 지붕 피해 8주택이라고 적지만 바로 아래 명단은 7개 항목이다. 이 부분집계를 새 확정 총계로 사용하지 않았다.",
                         "원문 개별 주택번호·주소·주민 식별정보와 사진은 공개용 데이터에 전사하지 않았다."],
        "sourcePages": [1, 2, 3, 4, 10, 26, 31, 33, 44], "locations": [],
    }
    for district, total, trees, roofs, garages in [("Brunei-Muara", 68, 54, 13, 1), ("Tutong", 11, 6, 5, None), ("Belait", 2, 2, 0, None), ("Temburong", 1, 1, 0, None)]:
        impacts = [impact("신고 합계", total, "건"), impact("나무 전도 신고", trees, "건"), impact("지붕 피해 신고", roofs, "건")]
        if garages is not None:
            impacts.append(impact("차고 붕괴 신고", garages, "건"))
        wind["locations"].append(district_point("wind-" + district.lower(), district, 3, impacts))

    flood = {
        "id": "NDMC-HIST-FLOOD-20250122", "sourceId": "NDMC-04",
        "title": "2025년 1~2월 Tutong 홍수", "titleOriginal": "LAPORAN SITUASI BANJIR DAERAH TUTONG 22 JANUARI HINGGA 03 FEBRUARI 2025",
        "type": "홍수", "recordKind": "historical_event", "dateStart": "2025-01-22", "dateEnd": "2025-02-03",
        "dateBasis": "표지의 보고 대상기간. 표지 갱신은 2월2일 22:00, 피해·배분 표는 2월3일 기준. dateEnd는 보고기간 종료이지 재난 종결 확인이 아님.",
        "districts": ["Tutong"],
        "summary": "Tutong 홍수 보고서의 8개 마을 침수 피해 주택 198동, 영향 도로 11개와 기관 조치·구호 기록을 전사했다. 구호 필요 주택은 요약177동과 상세표 합산183동이 달라 두 값을 함께 보존한다.",
        "metrics": [metric("침수 피해 주택", 198, "동", 30, "원문 Jumlah Rumah Terjejas. 8개 마을 표 합계. 사람·세대 수로 환산하지 않음."),
                    metric("피해 마을", 8, "개", 30), metric("영향 도로", 11, "개", 11),
                    metric("구호 필요 주택 · 요약", 177, "동", 28, "상세표 합산183과 불일치. 미확정 대안 값이며 더하지 않음."),
                    metric("구호 필요 주택 · 상세표 합산", 183, "동", 31, "41+55+19+20+33+15를 재계산. 공식 수정값이 아니며 요약177과 함께 검토해야 함."),
                    metric("구호 식량 재고", 49, "세트", 28, "Pusat Bahagia 보관 재고. 주택 수·배분대상 수와 합산하지 않음.")],
        "actions": [action("DDMC: 2025-01-24 14:00 Lamunin 소방서에 ICP 활성화, 피해지역 보트 배치.", 22),
                    action("Jabatan Bomba dan Penyelamat: 침수 모니터링·보고 공유와 보트 이동 지원.", 22),
                    action("ABDB: 1월25일부터 Panchong·Kuala Ungar·Penapar의 4개 체크포인트에서 학생·주민 교통 지원. 2월2일 이후 필요 감소 시 stand down 예정이라는 조건부 기록.", 22),
                    action("JAPEM: 1월29일부터 구호 식량 배분, 상황 장기화에 대비한 재고 준비.", 22),
                    action("경찰: 침수 영향 도로 교통 통제와 Lamunin ICP 지원. DPC: 지역 홍수·산사태 보고 협조.", 22),
                    action("2025-02-01 굴착기를 배치해 피해지역 배수로 굴착·정리 지원.", 27),
                    action("NDMC: 상황보고, 보트 연료와 ICP 행정 물품 지원, 추가 물류·대피시설 파악 준비.", 33)],
        "qualityNotes": ["요약 177동과 상세표 합산183동은 같은 구호 필요 지표의 불일치 값이다. 피해198동에 더하거나 서로 합산하지 않는다.",
                         "원문은 rumah(주택)를 집계한다. 실제 가구·세대·피해 인원으로 환산하지 않는다.",
                         "28쪽은 3개 mukim이라 쓰면서 Rambai·Lamunin·Ukong·Tanjong Maya 4개 이름을 열거한다. 30쪽 표의 마을-무킴 대응을 보존했다.",
                         "2쪽의 2025-12-09 회의일은 1~2월 보고기간과 맞지 않는다. 임의로 연도를 수정하지 않았다.",
                         "12~15쪽의 2023년 사진과 32쪽의 2024년 화재 피해자 거주 사례는 이번 홍수 피해로 집계하지 않았다.",
                         "PDF 지도는 좌표 원장이 아니다. 구 대표점은 행정 범위 안내용이며 마을·도로는 확인된 좌표가 없어 null이다."],
        "sourcePages": [1, 2, 11, 22, 23, 24, 25, 27, 28, 29, 30, 31, 32, 33],
        "locations": [district_point("flood-tutong", "Tutong", 30, [], "Tutong 보고지역을 찾기 위한 대표점. 피해198동은 아래8개마을 합계이며 이 대표점에 다시 가산하지 않음.")],
    }
    villages = [
        ("Benutan", "Rambai", 41, 41, "1월30일40동, 2월3일1동(당일 요청 접수)."),
        ("Kuala Ungar", "Rambai", 55, 55, "1월30일55동."),
        ("Rambai", "Rambai", 19, 19, "2월1일19동."),
        ("Panchong", "Lamunin", 20, 20, "1월29일5동, 1월30일8동, 2월1일7동."),
        ("Layong", "Lamunin", 33, 33, "2월1일33동."),
        ("Ukong", "Ukong", 11, None, "원문에 구호 불필요(일상활동 영향 없음)로 표시. 필요 수량을 임의 숫자로 채우지 않음."),
        ("Penapar", "Tanjong Maya", 15, 15, "2월2일10동, 2월3일5동. 2월2일 필요 요청 접수."),
        ("Tanjong Maya", "Tanjong Maya", 4, None, "원문에 구호 불필요(일상활동 영향 없음)로 표시. 필요 수량을 임의 숫자로 채우지 않음."),
    ]
    for name, mukim, affected, required, distribution in villages:
        impacts = [impact("침수 피해 주택", affected, "동")]
        if required is not None:
            impacts.append(impact("구호 필요 주택 · 상세표", required, "동"))
        loc = unlocated("flood-village-" + name.lower().replace(" ", "-"), name, "Tutong", 30, impacts,
                        f"Mukim {mukim}. 피해주택 근거30쪽, 구호 필요·배분 근거31쪽. 배분표: {distribution} 배분 수는 피해 총계에 더하지 않음.", "village")
        loc["sourcePages"] = [30, 31]
        flood["locations"].append(loc)
    roads = ["Jalan Penapar", "Jalan Pangkalan Dong", "Jalan Rambai", "Jalan Kuala Ungar", "Jalan Bangkuru", "Jalan Keranching", "Jalan Menuju Jambatan Benutan", "Simpang 3 Sulap Samat", "Jalan Sum Sum Panchong", "Jalan Kecil Layong", "Jalan Benutan"]
    for i, name in enumerate(roads, 1):
        flood["locations"].append(unlocated(f"flood-road-{i:02d}", name, "Tutong", 11, [],
                                           "11쪽 지도 표기 영향 도로. 도로 선형·침수구간·현재 통행상태는 미확보.", "road"))

    landslide = {
        "id": "NDMC-HIST-LANDSLIDE-BELIMBING", "sourceId": "NDMC-03", "title": "Belimbing 산사태 장기 사례",
        "titleOriginal": "ISU KEJADIAN TANAH SUSUR DI KG BELIMBING (개별 주택주소 생략)",
        "type": "산사태", "recordKind": "historical_event", "dateStart": "2020-08", "dateEnd": "2025-06-24",
        "dateBasis": "최초 발생은 원문에서 2020년8월까지만 확인되어 일자를 만들지 않음. 2025-06-24는 회의·보고일이며 사건 종결일이 아님.",
        "districts": ["Brunei-Muara"],
        "summary": "Belimbing의 반복 산사태와 정비·점검·기관 협의를 다룬 장기 사례다. 2020년8월 첫 발생 이후 연혁에 네 번째 발생까지 기록되어 있으며, 2025년 회의 당시 후속 정비와 완화 대책을 논의했다.",
        "metrics": [metric("연혁상 발생 차수", 4, "차", 4, "첫 발생·2차·3차·4차라는 원문 연혁 표기. 독립 사건4건이나 전체 발생 횟수로 합산하지 않음.")],
        "actions": [action("2020년8월 첫 발생 보고, 9월 BKTKS의 토사 제거 조치.", 4),
                    action("2021년8월 재발과 토사 제거·콘크리트 블록 보강 기록.", 4),
                    action("2022-12-27 세 번째 발생과 closure notice 발행 연혁 기록.", 4),
                    action("2023-04-26 JKR 토사 제거와 사면 재형성 작업 완료 기록.", 16),
                    action("2024년7월 네 번째 발생, 8월20일 점검에서 활동성 토사와 매몰된 보강벽 확인.", 4),
                    action("2024-10-15 JKR 토사 제거. 12월5일 점검에서는 당시 안정 상태와 정기 모니터링을 보고.", 4),
                    action("2025-01-20 자연 기반 대안 협의.", 4),
                    action("2025-05-17 기관 합동 해결방안 회의, 6월24일 후속 브리핑·회의.", 5),
                    action("BKTKS·JKR의 후속 정비는 견적·평가 및 상급 승인 대기 상태로 기재. 예정 착수를 완료로 처리하지 않음.", 27),
                    action("ABCi의 구조 안전 검토와 건축계획 재확인, 토지 관련 조정 및 복지 검토가 기록됨. 개인별 소유권·지원자격 판단은 제외.", 27),
                    action("수종·토질 기술평가·토지관계 확인을 전제로 식재 또는 단상형 구조 완화안을 검토.", 29)],
        "qualityNotes": ["dateEnd는 최신 회의일이다. 5쪽의 종료 예정일 XXX 2025는 미완성으로 사건 종료·복구 완료를 확인할 수 없다.",
                         "closure notice는 연혁상 2022-12-27, 6쪽 효력일은 2022-12-21로 기재됐다. 발행일/효력일 차이인지 원문 담당자 확인 필요.",
                         "2024-12-05의 안정 상태는 당시 점검 기록이며 현재 사면 안전을 의미하지 않는다.",
                         "거주자명·주택번호·토지 소유자·국적/체류 신분·개인별 지원자격·민원 링크를 제외했다. 주소를 포함하는 원본 파일 경로는 공개 데이터에서 생략하고 로컬 자료목록에서 추적한다.",
                         "정확한 사건 좌표는 전사하지 않았다. 지도는 Brunei-Muara 구 대표점이며 Belimbing 현장 위치가 아니다."],
        "sourcePages": [1, 3, 4, 5, 6, 16, 26, 27, 29],
        "locations": [district_point("landslide-brunei-muara", "Brunei-Muara", 26, [], "Belimbing 사례의 관할 구 참고점. 정확한 주택·사면 위치가 아님."),
                      unlocated("landslide-belimbing", "Kampong Belimbing", "Brunei-Muara", 3, [], "마을 단위 명칭만 보존. 개인 주택주소와 현장 좌표 제외.", "village")],
    }

    plan = {
        "id": "NDMC-PLAN-FIRE-MITIGATION-20250716", "sourceId": "NDMC-02",
        "title": "Rimba·Katok 및 Belait 산불 예방계획", "titleOriginal": "Mesyuarat Pelaksanaan Bufferzone dan Fire Breaker Sebagai Langkah Mitigasi Kebakaran Hutan",
        "type": "산불 예방", "recordKind": "mitigation_plan", "dateStart": "2025-07-16", "dateEnd": "2025-07-16",
        "dateBasis": "표지 회의일. 파일명의25 FEB2025와 다름. 계획 착공·준공일 또는 신규 산불 발생일이 아님.",
        "districts": ["Brunei-Muara", "Belait"],
        "summary": "Rimba·Katok의 완충구역, Badas·Seria Bypass·Rasau의 방화선·저류지 대안을 검토한 예방계획 자료다. 현장 조사·후속 평가·예산 승인 절차와 일부 시설 문제를 기록하며, 실제 산불 발생 사건이나 사업 완료 보고로 분류하지 않는다.",
        "metrics": [metric("Rimba 표기 계획구간", 5, "개", 7, "도면 Zon A~E의 표기 수. 완공 시설 수가 아님."),
                    metric("Katok 표기 계획구간", 4, "개", 24, "도면 Zon A~D의 표기 수. 완공 시설 수가 아님.")],
        "actions": [action("Jabatan Bomba dan Penyelamat의 제안: Rimba·Katok B는 완충구역, Badas·Seria Bypass·Rasau는 방화선과 저류지 대안.", 4),
                    action("추가 기술평가로 적합한 대책을 정하고 비용을 산출·요청한 뒤 승인 후 시행하는 후속 절차 제안.", 5),
                    action("Rimba 지역은2023-12-06 및2024-04-01, Katok 지역은2023-12-14 및2024-04-03 현장조사 연혁이 제시됨.", 2),
                    action("Katok A 전력시설 내부 소화전이 작동하지 않는다는 현장 조사 기록. 실제 수도 GIS 자산 연결·현재 고장 여부는 미확인.", 25),
                    action("Katok 지역 조사에 사면·옹벽 상태와 중장비 접근 제약을 기록해 현장 적합성 검토가 필요함.", 28),
                    action("Badas·Seria Bypass·Rasau는2023-12-19 기관 합동 조사 기록과 지도·사진을 포함.", 43)],
        "qualityNotes": ["파일명은25 FEB2025이지만 표지 회의일은2025-07-16이다. 날짜 근거를 표지로 고정했다.",
                         "50m는 해당 제안 도면의 폭 또는 평가 기준이다. 전국 법정 기준이나 실제 완공 폭으로 일반화하지 않는다.",
                         "문서가 언급하는2018·2024년 화재는 배경 조사 정보다. 별도 발생 원장을 확보하지 않아 새 산불 사건으로 생성하지 않았다.",
                         "40쪽 이미지 영역의 붉은 X는 원본 이미지 누락 가능성이 있어 지도로 사용하지 않았다.",
                         "Brunei-Muara·Belait는 계획지역의 구 단위 분류다. 대표점·구 경계는 계획 면적이나 화재 영향 범위가 아니다."],
        "sourcePages": [1, 2, 3, 4, 5, 7, 24, 25, 28, 29, 32, 35, 36, 40, 42, 43, 44],
        "locations": [district_point("plan-brunei-muara", "Brunei-Muara", 7, [], "Rimba·Katok 계획지역의 구 대표점. 계획구역 경계가 아님."),
                      district_point("plan-belait", "Belait", 43, [], "Badas·Seria Bypass·Rasau 계획지역의 구 대표점. 계획구역 경계가 아님.")],
    }
    for label, length in [("A", 766), ("B", 672), ("C", 425), ("D", 416), ("E", 997)]:
        plan["locations"].append(unlocated("plan-rimba-" + label.lower(), "Rimba · 계획구간 " + label, "Brunei-Muara", 7,
                                           [impact("도면 제안 폭", 50, "m"), impact("도면 제안 길이", length, "m")],
                                           "계획치이며 완공·공식 공통기준이 아님. 구간 선형은 미확보.", "plan_zone"))
    for label, name, length in [("A", "Katok A", 432), ("B", "Katok A", 590), ("C", "Katok B", 700), ("D", "Katok B", 719)]:
        plan["locations"].append(unlocated("plan-katok-" + label.lower(), name + " · 계획구간 " + label, "Brunei-Muara", 24,
                                           [impact("도면 제안 폭", 50, "m"), impact("도면 제안 길이", length, "m")],
                                           "계획치이며 완공·공식 공통기준이 아님. 개인 주택주소 제외, 구간 선형 미확보.", "plan_zone"))
    for i, name in enumerate(["Badas", "Seria Bypass", "Rasau"], 1):
        plan["locations"].append(unlocated(f"plan-belait-area-{i}", name, "Belait", 43, [], "방화선·저류지 검토 지역명. 실제 사업 경계·좌표와 완료 상태 미확보.", "plan_area"))

    events = [wind, flood, landslide, plan]
    all_locations = [loc for event in events for loc in event["locations"]]
    coverage = {
        "reportDocumentsIncluded": 4, "reportDocumentsAvailable": 4, "reportPagesTextExtracted": 152,
        "historicalEventRecords": 3, "mitigationPlanRecords": 1, "policyReferenceDocuments": 3,
        "locationRows": len(all_locations), "mappedRepresentativePoints": sum(loc["lat"] is not None for loc in all_locations),
        "exactIncidentPoints": 0, "unlocatedRows": sum(loc["lat"] is None for loc in all_locations),
        "mappingMethod": "GADM4.1 ADM1의 OGR PointOnSurface. 4개 도형 유효성·좌표범위·대표점 내부 포함 확인. 원본 도형을 변경하지 않음.",
        "mappingSourceUrl": GADM_URL, "mappingSourceSha256": sha256(original_gadm_bytes).hexdigest(),
        "mappingCurrentValidity": "공개 참고 경계이며 운영용 최신성 미검증. 사건 실제 좌표·영향 범위·현장 이동 안내로 사용하지 않음.",
        "reviewedVisualPages": {f"NDMC-{k:02d}": v for k, v in VISUAL_PAGES.items()},
        "transcriptionScope": ["Report Template4문서152쪽 전체에서 텍스트를 추출하고 핵심 집계·표·지도18쪽을 직접 렌더 대조.",
                               "강풍:4개구별 신고/유형 표 전수 및 전체집계·기관조치. 개별주택 주소목록은 전사 범위 제외.",
                               "홍수:8개마을 피해주택/구호 필요 표 전수, 양수 배분 기록, 영향도로11개명, 주요기관조치.",
                               "산사태:발생차수·장기 연혁·일반화 가능한 기관조치·후속계획. 개인 식별·주소·소유권·자격판단 제외.",
                               "산불 예방:계획유형·Rimba5/Katok4구간 치수·Belait3개지역명·주요조사와후속절차. 사업완료로 표시하지 않음."],
        "notFullyTranscribed": ["개별 주소·주민 식별정보, 사진 내용 전체, 문서 내 모든 자유서술과 공사 세부자료.",
                                "홍수 배분표의 회색/빈셀과 비배분 표시를 새0값으로 전사하지 않음. 날짜별 양수 기록만 보존.",
                                "정책·NaSOP·법령3문서는출처 목록에만 포함하고 사건으로 생성하지 않음.",
                                "문서지도를 재난 도형으로 벡터화하거나 원문이 제시하지 않은 위경도를 생성하지 않음."],
        "aggregationRules": ["event metrics는 표제 합계와 분류·대안·서로다른 단위가 함께 있으므로 무조건 합산하지 않음.",
                             "강풍 전체82와 구별68/11/2/1 및 유형63/18/1은 같은 신고의 분류다.",
                             "홍수198은마을8행 합계. 177/183은구호필요의상충값. 배분수·재고49세트와 합산금지.",
                             "지도대표점8개는사건8건을뜻하지않음. 과거사건3개와예방계획1개로구분."],
        "privacy": "공개 시안 JSON에 개인명·주택 상세주소·소유권·신분·민원링크를 제외. 주소가 포함된 NDMC-03 원본 경로는 restricted:NDMC-03으로 대체하고 로컬 자료목록에서 추적. 상세 텍스트/렌더 근거는 public assets 밖에 보관.",
        "extractionWarnings": "PDF 숫자객체 오류 경고가 있었고 일부 서로게이트 문자는U+FFFD로대체. 숫자집계와 사용한 표는 렌더로 재확인. 원문은 수정하지 않음.",
    }
    data = {"version": "1.0.0", "generatedAt": "2026-10-01", "sources": sources, "events": events, "coverage": coverage}
    assert len({event["id"] for event in events}) == len(events)
    assert len({loc["id"] for loc in all_locations}) == len(all_locations)
    assert sum(x[2] for x in villages) == 198
    assert sum(x[3] or 0 for x in villages) == 183
    assert sum(loc["impacts"][0]["value"] for loc in wind["locations"]) == 82
    for event in events:
        src = next(s for s in sources if s["id"] == event["sourceId"])
        for page in event["sourcePages"]:
            assert 1 <= page <= src["pages"]
        for item in event["metrics"] + event["actions"]:
            assert 1 <= item["page"] <= src["pages"]
        for loc in event["locations"]:
            assert loc["district"] in points
            assert 1 <= loc["page"] <= src["pages"]
            assert all(1 <= p <= src["pages"] for p in loc.get("sourcePages", []))
            assert (loc["lat"] is None) == (loc["lng"] is None)
            if loc["lat"] is not None:
                assert loc["precision"] == "district" and math.isfinite(loc["lat"]) and math.isfinite(loc["lng"])
    (ASSETS / "ndmc-history.json").write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n")
    check = {"eventRecords": len(events), "recordKinds": dict(Counter(e["recordKind"] for e in events)),
             "locationRows": len(all_locations), "mappedPoints": coverage["mappedRepresentativePoints"],
             "districts": points, "districtGeometryPreserved": True, "windReportSum": 82,
             "floodAffectedHouseSum": 198, "floodRequiredHouseDetailSum": 183,
             "sourceOriginalHashesMatch": True, "outputSha256": sha256((ASSETS / "ndmc-history.json").read_bytes()).hexdigest()}
    (EVIDENCE / "NDMC_전사검증.json").write_text(json.dumps(check, ensure_ascii=False, indent=2) + "\n")
    assert GADM_PATH.read_bytes() == original_gadm_bytes
    print(json.dumps(check, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
