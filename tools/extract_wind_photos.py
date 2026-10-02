#!/usr/bin/env python3
"""Extract reviewed photographs from NDMC-01 without generating image content.

Run with the bundled Python runtime (pypdf, pdfplumber and Pillow). The selected
native PDF image pixels are cropped, losslessly saved to PNG and downscaled only
when larger than the output limit. No source PDF or private page text is changed.
"""
from __future__ import annotations

import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path

import pdfplumber
from PIL import Image, ImageDraw, ImageOps
from pypdf import PdfReader


APP = Path(__file__).resolve().parents[1]
PDF = APP / "assets/ndmc-documents/NDMC-01.pdf"
OUT_DIR = APP / "assets/disaster-photos/wind"
MANIFEST = APP / "assets/disaster-photos-wind.json"
PDF_SHA = "b4abd240531d43f7d60fffe8ded465091800638f55d9edbb7e4d618f22823507"
EVENT_ID = "NDMC-HIST-WIND-20240830"
SOURCE_CAPTIONS = {
    9: "Siaran Akhbar | 30 Ogos 2024",
    27: "Kejadian Pokok Tumbang di kawasan Bangunan berhadapan bangunan Kiulap Mall. Jam Panggilan: 1309 tengahari.",
    28: "Kejadian Pokok Tumbang di Jalan Raya Kawasan Jalan Gadong.",
    29: "Kejadian Pokok Tumbang di Jalan Raya Kawasan Kg Wasan.",
    30: "Kejadian Jendela Kaca Pecah di Bangunan Flat Kg Menglait.",
    31: "Kejadian Atap Terbang di Kg Ayer. Pihak Bomba telah dan sedang mengambil tindakan untuk menutup kawasan terjejas dengan canvas. Sebuah jeti di Kg Pandai Besi telahpun roboh.",
    34: "Kejadian Atap terbang Rumah di Kampong Tanjong Maya. Rumah Berdekatan Kawasan Sekolah Menengah Tanjong Maya.",
    35: "Kejadian Pokok Tumbang di Jalan Raya Kg Tanah Burok, Penanjong, Tutong. Jam Panggilan: 1252 tengahari.",
    36: "Kejadian Kem Roboh Gerai Makanan Balai Raya Kg Lamunin, Tutong.",
    37: "Kejadian Pokok Tumbang di Jalan Raya Kawasan Kg. Padnunok. Panggilan jam 1310 petang. Jalan raya telah dapat dilalui setelah dibersihkan oleh anggota Bomba dan dipantau oleh anggota Polis.",
    38: "Kejadian Atap Terbang, Kg. Bukit Udal. Terjejas atap terbang bahagian dapur. Pemasangan Kanvas oleh pihak Bomba dan Penyelamat.",
    43: "Kejadian Pokok Tumbang Di Jalan Raya Kawasan Kg Semabat, Daerah Temburong.",
}
# Each pixel rectangle was checked against the native image and its page layout.
# On overlapping/page-clipped slides, crop to the visible photograph rectangle.
# Names/addresses printed beside photographs are never included in these crops.
SPECS = [
    (9, "Image51", (0, 0, 720, 515), "기상 보도자료에 실린 폭풍 구름 사진", None, "reference"),
    (27, "Image93", None, "Kiulap Mall 맞은편 건물 앞 나무 전도", "Kiulap Mall 맞은편", "event"),
    (28, "Image96", None, "Jalan Gadong 도로의 강풍 영향 현장", "Jalan Gadong", "event"),
    (29, "Image99", None, "Kampong Wasan 도로의 나무 전도 현장", "Kampong Wasan", "event"),
    (30, "Image102", None, "Kampong Menglait 공동주택 유리창 피해 관련 사진", "Kampong Menglait", "event"),
    (31, "Image107", None, "Kg Ayer 지붕 피해·방수포 설치 관련 현장", "Kampong Ayer", "event"),
    (31, "Image106", (0, 39, 594, 701), "Kg Ayer 수상 주택 주변 강풍 피해 관련 현장", "Kampong Ayer", "event"),
    (31, "Image105", (0, 40, 540, 722), "Kg Ayer 수상 구조물 주변 강풍 피해 관련 현장", "Kampong Ayer", "event"),
    (34, "Image115", (0, 0, 720, 1260), "Kampong Tanjong Maya 주택 지붕 피해 관련 현장", "Kampong Tanjong Maya", "event"),
    (35, "Image119", None, "Penanjong·Tanah Burok 도로를 가로막은 나무", "Penanjong · Jalan Tanah Burok", "event"),
    (35, "Image118", (0, 37, 807, 580), "Penanjong·Tanah Burok 도로 옆 나무 전도 현장", "Penanjong · Jalan Tanah Burok", "event"),
    (35, "Image120", (0, 0, 1536, 688), "Penanjong·Tanah Burok 도로의 나무와 잔해", "Penanjong · Jalan Tanah Burok", "event"),
    (36, "Image123", None, "Kampong Lamunin 마을회관 음식점 천막 붕괴 관련 현장", "Kampong Lamunin", "event"),
    (37, "Image126", None, "Kampong Padnunok 도로 정리 후 현장", "Kampong Padnunok", "event"),
    (38, "Image129", (16, 16, 588, 393), "Bukit Udal 주택 외부의 떨어진 지붕판", "Kampong Bukit Udal", "event"),
    (38, "Image129", (16, 403, 201, 587), "Bukit Udal 주택 내부에서 본 지붕 손상", "Kampong Bukit Udal", "event"),
    (38, "Image129", (210, 403, 394, 587), "Bukit Udal 주택 지붕 피해 외부 모습", "Kampong Bukit Udal", "event"),
    (38, "Image129", (404, 403, 588, 587), "Bukit Udal 주택 지붕과 벽체 주변", "Kampong Bukit Udal", "event"),
    (38, "Image129", (16, 597, 201, 780), "Bukit Udal 주택 내부 바닥의 잔해", "Kampong Bukit Udal", "event"),
    (38, "Image129", (210, 597, 394, 780), "Bukit Udal 주택 내부 지붕 개구부", "Kampong Bukit Udal", "event"),
    (38, "Image129", (404, 597, 588, 780), "Bukit Udal 주택 천장과 지붕 피해", "Kampong Bukit Udal", "event"),
    (38, "Image130", (16, 16, 588, 200), "Bukit Udal 지붕 위 방수포 설치 작업", "Kampong Bukit Udal", "event"),
    (38, "Image130", (16, 210, 588, 393), "Bukit Udal 방수포를 펼치는 대응 작업", "Kampong Bukit Udal", "event"),
    (38, "Image130", (16, 403, 588, 587), "Bukit Udal 지붕 피해 대응 작업 전경", "Kampong Bukit Udal", "event"),
    (38, "Image130", (16, 597, 588, 781), "Bukit Udal 주택 측면 방수포 설치 현장", "Kampong Bukit Udal", "event"),
    (43, "Image143", None, "Kampong Semabat 도로변 나무 전도 현장", "Kampong Semabat", "event"),
]


def require(value, message):
    if not value:
        raise ValueError(message)


def png_bytes(image, max_size):
    image = image.convert("RGB")
    if max(image.size) > max_size:
        image = ImageOps.contain(image, (max_size, max_size), Image.Resampling.LANCZOS)
    out = BytesIO()
    image.save(out, format="PNG", optimize=False)
    return image, out.getvalue()


def source_bbox(layout, pixel_crop, size):
    x0, y0, x1, y1 = pixel_crop
    sx = (layout["x1"] - layout["x0"]) / size[0]
    sy = (layout["bottom"] - layout["top"]) / size[1]
    return [round(layout["x0"] + x0 * sx, 5), round(layout["top"] + y0 * sy, 5),
            round(layout["x0"] + x1 * sx, 5), round(layout["top"] + y1 * sy, 5)]


def build():
    raw = PDF.read_bytes()
    require(hashlib.sha256(raw).hexdigest() == PDF_SHA, "PDF changed; review photograph selections before extracting")
    reader = PdfReader(BytesIO(raw))
    photos, files, contact_images = [], {}, []
    page_indices = {}
    selected_images = {(page, name) for page, name, *_ in SPECS}
    excluded = []
    with pdfplumber.open(BytesIO(raw)) as document:
        native_cache = {}
        for page_number, image_name, rectangle, caption, place, context in SPECS:
            page_indices[page_number] = page_indices.get(page_number, 0) + 1
            index = page_indices[page_number]
            key = (page_number, image_name)
            if key not in native_cache:
                source = next(image for image in reader.pages[page_number - 1].images if Path(image.name).stem == image_name)
                native_cache[key] = source.image.convert("RGB")
            native = native_cache[key]
            layout = next(image for image in document.pages[page_number - 1].images if image["name"] == image_name)
            rect = rectangle or (0, 0, *native.size)
            require(0 <= rect[0] < rect[2] <= native.width and 0 <= rect[1] < rect[3] <= native.height, "Invalid crop")
            cropped = native.crop(rect)
            full, full_bytes = png_bytes(cropped, 1280)
            thumb, thumb_bytes = png_bytes(cropped, 400)
            photo_id = f"NDMC-01-P{page_number:02d}-{index:02d}"
            stem = f"wind-p{page_number:02d}-{index:02d}"
            src = f"assets/disaster-photos/wind/{stem}.png"
            thumbnail = f"assets/disaster-photos/wind/{stem}-thumb.png"
            files[src], files[thumbnail] = full_bytes, thumb_bytes
            note = "원문 사진 페이지의 캡션으로 강풍 상위 이력에 연결. 개별 신고번호 직접 표기가 없어 특정 신고에 연결하지 않음. 촬영일은 확인되지 않음."
            if context == "reference":
                note = "2024-08-30 기상 보도자료에 실린 기상상황 참고 사진. 보도자료 날짜는 촬영일이 아니며 현장 피해 사진으로 분류하지 않음. 촬영 위치 미확인. 하단 설명·로고는 사진 영역에서 제외."
            if page_number == 31:
                note += " 해당 페이지는 여러 수상 주택과 부두 피해를 함께 설명하므로 개별 사진의 주택·소유자·피해 신고를 확정하지 않음."
            if page_number == 38:
                note += " 원문 콜라주에서 개별 사진 구역만 분리했으며 사진 밖의 주민명·상세주소는 제외."
            photos.append({
                "id": photo_id, "sourceId": "NDMC-01", "page": page_number, "index": index,
                "src": src, "thumbnailSrc": thumbnail, "width": full.width, "height": full.height,
                "captionKo": caption, "sourceCaption": SOURCE_CAPTIONS[page_number], "locationName": place,
                "capturedAt": None, "datePrecision": None, "eventIds": [EVENT_ID], "reportIds": [], "groupIds": [],
                "context": context, "relationshipNote": note,
                "crop": {"bbox": source_bbox(layout, rect, native.size), "coordinateSystem": "pdf_points_top_left"},
                "sourceImage": {"name": image_name, "width": native.width, "height": native.height, "pixelCrop": list(rect)},
                "extractionMethod": "native_pdf_image_crop",
                "sha256": hashlib.sha256(full_bytes).hexdigest(),
                "thumbnailSha256": hashlib.sha256(thumb_bytes).hexdigest(),
            })
            contact_images.append((photo_id, full))
        for page_number, page in enumerate(document.pages, 1):
            for image in page.images:
                if (page_number, image["name"]) in selected_images:
                    continue
                if image["name"] in ("Image6", "Image17", "Image86", "Image45"):
                    reason = "문서 서식·머리글·장식 이미지로 현장 사진이 아님."
                elif page_number == 1:
                    reason = "표지 배경 하늘 사진. 해당 강풍 현장 사진이라는 근거 없음."
                elif page_number == 6:
                    reason = "강우 예보 그래프로 사진이 아님."
                elif page_number in (7, 8):
                    reason = "기상 경보 지도·공지로 현장 사진이 아님."
                elif page_number in (10, 11, 26, 33, 40, 42):
                    reason = "지역 지도 이미지로 현장 사진이 아님."
                else:
                    reason = "보도자료·전력 공급 공지 화면으로 현장 사진이 아님."
                excluded.append({"page": page_number, "sourceImage": image["name"], "reason": reason})

    # Review-only contact sheet: thumbnail layout, never used as a source photo.
    cell_w, cell_h, columns = 340, 245, 4
    sheet = Image.new("RGB", (columns * cell_w, ((len(contact_images) + columns - 1) // columns) * cell_h), "#e6e9ed")
    draw = ImageDraw.Draw(sheet)
    for n, (photo_id, image) in enumerate(contact_images):
        x, y = (n % columns) * cell_w, (n // columns) * cell_h
        small = ImageOps.contain(image, (cell_w - 16, cell_h - 35), Image.Resampling.LANCZOS)
        sheet.paste(small, (x + (cell_w - small.width) // 2, y + 25))
        draw.text((x + 8, y + 7), photo_id, fill="#111827")
    buffer = BytesIO(); sheet.save(buffer, format="PNG")
    files["assets/disaster-photos/wind/wind-contact-sheet.png"] = buffer.getvalue()

    require(len(photos) == 26 and sum(p["context"] == "event" for p in photos) == 25, "Unexpected photo count")
    require(len({p["id"] for p in photos}) == 26, "Duplicate photo ID")
    require(all(max(p["width"], p["height"]) <= 1280 for p in photos), "Output too large")
    require(all(not p["reportIds"] and p["capturedAt"] is None for p in photos), "Unsupported identity/date inference")
    require(PDF.read_bytes() == raw, "Source PDF changed during extraction")
    manifest = {
        "version": "1", "sourceId": "NDMC-01",
        "source": {"src": "assets/ndmc-documents/NDMC-01.pdf", "sha256": PDF_SHA, "pagesReviewed": list(range(1, 45))},
        "counts": {"photos": 26, "eventPhotos": 25, "referencePhotos": 1, "directReportLinks": 0, "knownCaptureDates": 0},
        "contactSheet": "assets/disaster-photos/wind/wind-contact-sheet.png",
        "extraction": {"method": "native PDF raster image crops", "maxImageSize": 1280, "maxThumbnailSize": 400,
                       "upscaled": False, "sourceModified": False, "imageContentGenerated": False,
                       "review": "All selected crops visually checked against their page captions; 38-page collages separated into 11 photo regions."},
        "photos": photos, "excluded": excluded,
    }
    return manifest, files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Re-extract in memory and verify the saved manifest and PNG hashes")
    args = parser.parse_args()
    manifest, files = build()
    manifest_bytes = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    if args.check:
        require(MANIFEST.exists() and MANIFEST.read_bytes() == manifest_bytes, "Manifest missing or stale")
        for name, data in files.items():
            require((APP / name).exists() and (APP / name).read_bytes() == data, f"Photo missing or stale: {name}")
    else:
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        for name, data in files.items():
            (APP / name).write_bytes(data)
        MANIFEST.write_bytes(manifest_bytes)
    print(json.dumps({"manifest": str(MANIFEST), "checkOnly": args.check, **manifest["counts"], "pngFiles": len(files), "validation": "passed"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
