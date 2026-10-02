#!/usr/bin/env python3
"""Extract reviewed photographs from NDMC-04 without changing the source PDF.

Uses native PDF image objects so page titles, tables, map arrows and neighboring
content cannot leak into a photograph. Explicit pixel crops remove a map/stamp
or split an existing four-photo collage; they never synthesize image content.
Every output records its native crop and equivalent top-left PDF-point bounds.

Run with the bundled Python (pypdf, pdfplumber and Pillow). --check only verifies
existing output bytes, provenance, dimensions, relationships and crop coverage.
"""
from __future__ import annotations
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
PDF = APP / 'assets/ndmc-documents/NDMC-04.pdf'
DIRECTORY = APP / 'assets/disaster-photos/flood'
MANIFEST = APP / 'assets/disaster-photos-flood.json'
EVENT_ID = 'NDMC-HIST-FLOOD-20250122'
REVIEW_DIR = Path('/private/tmp/brunei-flood-photo-review')
SPECS = []


def add(page, image, caption, source_caption, location=None, context='event',
        date=None, crop=None, note=None, additional_pages=None):
    SPECS.append(dict(page=page, image=image, caption=caption,
                      source_caption=source_caption, location=location, context=context,
                      date=date, crop=crop, note=note, additional_pages=additional_pages or []))


# The cover presents aerial views but gives no date or individual place caption.
add(1, 'Image15.jpg', '범람한 하천과 도로 주변 항공 참고 사진', 'LAPORAN SITUASI BANJIR DAERAH TUTONG',
    context='reference', note='2025년 Tutong 홍수 보고서 표지 사진. 사진별 촬영일·지점과 해당 발생의 직접 연결은 미확인.')
add(1, 'Image14.jpg', '침수된 도로 주변 항공 참고 사진', 'LAPORAN SITUASI BANJIR DAERAH TUTONG',
    context='reference', note='2025년 Tutong 홍수 보고서 표지 사진. 사진별 촬영일·지점과 해당 발생의 직접 연결은 미확인.')
# These regional impact examples include districts outside Tutong. Do not
# portray them as verified Tutong event sites, or invent individual events.
for name, label, crop in [
    ('Image36.jpg', '건물 앞 야간 침수', None),
    ('Image37.jpg', '사면 토사로 영향을 받은 도로', None),
    ('Image38.jpg', '건물 주변 침수', None),
    ('Image39.jpg', '야간 도로 침수', [0, 0, 303, 201]),
    ('Image40.jpg', '수목 사이 도로 침수', None),
    ('Image41.jpg', '토사가 쌓인 도로', None),
    ('Image42.jpg', '도시 도로 야간 침수', None),
]:
    add(5, name, label + ' · 집중호우 영향 참고',
        'IMPAK KEJADIAN TURUNAN HUJAN TINGGI 22 DAN 28 JANUARI 2025',
        context='reference', crop=crop,
        note='여러 구의 집중호우 영향을 설명하는 페이지의 참고 사진. 사진별 구·지점·촬영일은 명시되지 않아 Tutong의 특정 피해 현장으로 확정하지 않음.')

add(12, 'Image72.jpg', 'Jalan Benutan 도로 침수 · 과거 참고 사진', 'JALAN BENUTAN',
    'Jalan Benutan', 'reference', '2023-11-24',
    note='PDF 텍스트에 Gambar pada 24.11.2023 기재. 2025년 발생 사진으로 집계하지 않음.')
add(13, 'Image75.jpg', 'Jalan Kuala Ungar–Benutan 주변 침수 · 과거 참고 사진', 'JALAN KUALA UNGAR - BENUTAN',
    'Jalan Kuala Ungar–Benutan', 'reference', '2023-11-26',
    note='PDF 텍스트에 Gambar pada 26.11.2023 기재. 2025년 발생 사진으로 집계하지 않음.')
add(14, 'Image80.jpg', 'Jalan Pangkalan Dong 침수 · 과거 참고 사진', 'JALAN PANGKALAN DONG',
    'Jalan Pangkalan Dong', 'reference', '2023-11-26',
    note='PDF 텍스트에 Gambar pada 26.11.2023 기재. 2025년 발생 사진으로 집계하지 않음.')
add(15, 'Image84.jpg', 'Jalan Bangkuru 침수와 보트 · 촬영일 확인 필요', 'JALAN BANGKURU',
    'Jalan Bangkuru', 'reference', crop=[0, 0, 1280, 670], additional_pages=[25, 29],
    note='날짜 근거 충돌: PDF 텍스트는 Gambar pada 26.11.2023, 내장 원사진의 날짜 표시는 Jan 24, 2025. 촬영일을 확정하지 않고 참고 사진으로 보존. 하단 지도·좌표 표시는 잘라냄. p25·29의 동일 보트 사진 변형은 중복 등록하지 않음.')
for page, name, location in [
    (16, 'Image88.jpg', 'Jalan Keranching'),
    (17, 'Image92.jpg', 'Simpang 3 Sulap Samat'),
    (18, 'Image96.jpg', 'Jalan Menuju Jambatan Benutan'),
    (19, 'Image100.jpg', 'Jalan Kecil Layong'),
    (20, 'Image104.jpg', 'Jalan Rambai'),
    (21, 'Image108.jpg', 'Jalan Penapar'),
]:
    add(page, name, location + ' 침수 현장', location.upper(), location)

add(22, 'Image112.jpg', '구호 물품 준비 현장', 'TINDAKAN PELBAGAI AGENSI')
add(23, 'Image115.jpg', 'Lamunin 현장지휘소 기관 합동 회의', 'PENGAKTIFAN INCIDENT COMMAND POST (ICP) LAMUNIN', 'ICP Lamunin')
add(24, 'Image118.jpg', '주민 이동을 돕는 수송 지원', 'KHIDMAT BANTUAN PENGANGKUTAN ABDB', additional_pages=[22],
    note='p22에도 같은 장면의 작은 사진이 사용됨. p24 내장 고해상도 사진 한 장으로 통합. 촬영일과 해당 수송 지점은 사진별로 명시되지 않음.')
add(24, 'Image119.jpg', '도로변 수송 지원 거점', 'KHIDMAT BANTUAN PENGANGKUTAN ABDB')
add(25, 'Image126.jpg', '홍수 대응용 보트 배치 참고', 'PENGKERAHAN PERAHU BAGI JALAN TERPUTUS HUBUNGAN', 'Kuala Ungar',
    additional_pages=[29], note='자산 배치 지도에 삽입된 보트 사진. 일반 마을 수준만 표기하며 주택 주소·소유자 정보는 전사하지 않음. 촬영일 미확인.')
add(25, 'Image129.jpg', 'Lamunin 소방서와 현장지휘소', 'ICP Balai Bomba Lamunin', 'Balai Bomba Lamunin',
    additional_pages=[29], note='자산 배치 지도에 삽입된 공공 대응시설 사진. 촬영일 미확인.')
add(26, 'Image132.jpg', 'Rambai 주민 지원용 보트', 'PENGKERAHAN PERAHU BAGI PENDUDUK TERJEJAS · RAMBAI', 'Rambai')
add(26, 'Image133.jpg', 'Layong 주민 지원용 보트', 'PENGKERAHAN PERAHU BAGI PENDUDUK TERJEJAS · LAYONG', 'Layong')
add(26, 'Image134.jpg', '구명 장비를 실은 지원 보트', 'PENGKERAHAN PERAHU BAGI PENDUDUK TERJEJAS')
add(26, 'Image135.jpg', 'Kuala Ungar 주민 지원용 보트', 'PENGKERAHAN PERAHU BAGI PENDUDUK TERJEJAS · KUALA UNGAR', 'Kuala Ungar')
add(27, 'Image138.jpg', '굴착기 투입과 현장 지원', 'PENGKERAHAN EXCAVATOR', 'Jalan Rambai',
    date='2025-02-01', crop=[0, 180, 706, 701],
    note='본문의 투입일 2025-02-01과 내장 원사진의 1 Feb 2025 표시가 일치. 사진 상단 방향 표시와 하단 지도·좌표·기기 표시는 잘라냄.')
# Split the four photographs already arranged within a single embedded image.
for i, crop in enumerate([[11, 11, 206, 290], [213, 11, 407, 290], [11, 297, 206, 574], [213, 297, 407, 574]], 1):
    add(28, 'Image141.jpg', f'구호 식량 전달 현장 {i}', 'PENGAGIHAN CATUAN MAKANAN', crop=crop,
        note='원문에 실린 4장 합성 배치에서 개별 사진 영역을 분리. 주민 이름·주택 주소·촬영일·사진별 마을은 원문에 명시되지 않아 추가하지 않음.')
add(29, 'Image145.jpg', '침수 구간 주민 수송 차량 배치', 'LOKASI PENGKERAHAN ASET PELBAGAI AGENSI',
    note='자산 배치 지도에 삽입된 수송 대응 사진. 지도상의 개별 주택 표기는 전사하지 않음. 촬영일 미확인.')

EXCLUDED = [
    {'pages': [2,3,4,6,7,8,9,10,11,30,31,33], 'reason': '기상 안내·차트·표·지도·텍스트만 있는 페이지로 현장 사진 없음.'},
    {'pages': list(range(1,32)) + [33], 'image': 'Image5.png', 'reason': '반복 슬라이드 배경. 현장 사진 아님.'},
    {'page': 1, 'image': 'Image7.png', 'reason': '보고서 제목 배너.'},
    {'pages': list(range(12,22)), 'reason': '각 페이지의 위치 지도·연결선은 사진에서 제외.'},
    {'page': 22, 'image': 'Image111.jpg', 'duplicateOf': 'NDMC04-P24-01', 'reason': 'p24 고해상도 사진과 동일한 수송 지원 장면.'},
    {'page': 25, 'image': 'Image122.jpg', 'reason': '자산 배치 지도.'},
    {'page': 25, 'image': 'Image127.png', 'reason': '지도 기호.'},
    {'page': 25, 'image': 'Image125.jpg', 'duplicateOf': 'NDMC04-P15-01', 'reason': 'p15 보트 사진의 작은 변형. 날짜 충돌은 대표 사진에 명시.'},
    {'page': 29, 'image': 'Image122.jpg', 'reason': '자산 배치 지도.'},
    {'page': 29, 'image': 'Image127.png', 'reason': '지도 기호.'},
    {'page': 29, 'image': 'Image144.jpg', 'duplicateOf': 'NDMC04-P15-01', 'reason': 'p15 보트 사진의 작은 변형.'},
    {'page': 29, 'image': 'Image126.jpg', 'duplicateOf': 'NDMC04-P25-01', 'reason': 'p25 보트 사진과 동일.'},
    {'page': 29, 'image': 'Image129.jpg', 'duplicateOf': 'NDMC04-P25-02', 'reason': 'p25 Lamunin 소방서 사진과 동일.'},
    {'page': 32, 'reason': '2024-05-23부터 화재 피해 가구가 입주한 주거시설 설명과 지도. 2025 Tutong 홍수 현장 사진 또는 현재 대피시설 이용 증거로 오인될 수 있어 제외.'},
]


def build():
    from PIL import Image, ImageDraw
    import pdfplumber
    from pypdf import PdfReader
    DIRECTORY.mkdir(parents=True, exist_ok=True)
    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    reader = PdfReader(PDF)
    photos, page_counts = [], Counter()
    with pdfplumber.open(PDF) as source:
        for spec in SPECS:
            page = spec['page']; page_counts[page] += 1; index = page_counts[page]
            original = next(im for im in reader.pages[page-1].images if im.name == spec['image'])
            native = original.image.convert('RGB')
            pixel_crop = spec['crop'] or [0, 0, native.width, native.height]
            assert 0 <= pixel_crop[0] < pixel_crop[2] <= native.width
            assert 0 <= pixel_crop[1] < pixel_crop[3] <= native.height
            image = native.crop(pixel_crop)
            image.thumbnail((1280,1280), Image.Resampling.LANCZOS)
            stem = f'ndmc04-p{page:02d}-{index:02d}'
            output = DIRECTORY / f'{stem}.png'
            thumb_path = DIRECTORY / f'{stem}-thumb.png'
            image.save(output, optimize=True)
            thumb = image.copy(); thumb.thumbnail((400,400), Image.Resampling.LANCZOS); thumb.save(thumb_path, optimize=True)
            original_bbox = next(im for im in source.pages[page-1].images if im['name'] == spec['image'].split('.')[0])
            x0, y0, x1, y1 = [original_bbox[k] for k in ('x0','top','x1','bottom')]
            px0, py0, px1, py1 = pixel_crop
            bbox = [x0 + (x1-x0)*px0/native.width, y0 + (y1-y0)*py0/native.height,
                    x0 + (x1-x0)*px1/native.width, y0 + (y1-y0)*py1/native.height]
            photos.append({
                'id': f'NDMC04-P{page:02d}-{index:02d}', 'sourceId': 'NDMC-04', 'page': page, 'index': index,
                'src': str(output.relative_to(APP)), 'thumbnailSrc': str(thumb_path.relative_to(APP)),
                'width': image.width, 'height': image.height, 'captionKo': spec['caption'],
                'sourceCaption': spec['source_caption'], 'locationName': spec['location'],
                'capturedAt': spec['date'], 'datePrecision': 'day' if spec['date'] else None,
                'eventIds': [EVENT_ID], 'reportIds': [], 'groupIds': [], 'context': spec['context'],
                'relationshipNote': spec['note'] or '2025 Tutong 홍수 보고서의 현장·대응 설명에 실린 사진. 촬영일은 사진별로 확인되지 않음.',
                'crop': {'bbox': [round(v,6) for v in bbox], 'coordinateSystem': 'pdf_points_top_left',
                         'sourceImageName': spec['image'], 'sourcePixelBBox': pixel_crop,
                         'sourceImageSize': [native.width,native.height], 'method': 'native_pdf_image_crop'},
                'additionalSourcePages': spec['additional_pages'],
                'sha256': hashlib.sha256(output.read_bytes()).hexdigest(),
                'thumbnailSha256': hashlib.sha256(thumb_path.read_bytes()).hexdigest(),
            })
    data = {'version': '1', 'sourceId': 'NDMC-04', 'sourcePath': str(PDF.relative_to(APP)),
            'sourceSha256': hashlib.sha256(PDF.read_bytes()).hexdigest(), 'photos': photos, 'excluded': EXCLUDED,
            'extractionNote': 'PDF 원본의 내장 사진을 직접 추출하고 명시한 영역만 자름. 사진 합성·색상 보정·좌표 추정 없음. 공개 지명 외 주민 이름·주택 주소는 캡션에 전사하지 않음.'}
    MANIFEST.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    # Review-only contact sheets deliberately stay out of the served asset tree.
    for batch in range((len(photos)+19)//20):
        subset = photos[batch*20:(batch+1)*20]
        sheet = Image.new('RGB', (1200,300*((len(subset)+3)//4)), '#d8dce0'); draw = ImageDraw.Draw(sheet)
        for i,p in enumerate(subset):
            im=Image.open(APP / p['src']); im.thumbnail((286,255), Image.Resampling.LANCZOS)
            x=i%4*300; y=i//4*300
            sheet.paste(im,(x+(300-im.width)//2,y+28+(255-im.height)//2))
            draw.text((x+7,y+7), f"{p['id']} | {p['context']} | {p['capturedAt'] or 'date unknown'}", fill='#111111')
        sheet.save(REVIEW_DIR / f'final-contact-{batch+1}.jpg', quality=94)
    return data


def check():
    from PIL import Image
    data=json.loads(MANIFEST.read_text())
    assert data['sourceSha256']==hashlib.sha256(PDF.read_bytes()).hexdigest()
    assert len(data['photos'])==35, len(data['photos'])
    ids={p['id'] for p in data['photos']}; assert len(ids)==35
    hashes=[]
    for p in data['photos']:
        assert p['eventIds']==[EVENT_ID] and p['reportIds']==[]
        assert p['context'] in ('event','reference')
        assert p['crop']['coordinateSystem']=='pdf_points_top_left'
        assert len(p['crop']['bbox'])==4
        path=APP/p['src']; im=Image.open(path); th=Image.open(APP/p['thumbnailSrc'])
        assert (im.width,im.height)==(p['width'],p['height'])
        assert max(im.size)<=1280 and max(th.size)<=400
        assert im.width>100 and im.height>90
        assert p['sha256']==hashlib.sha256(path.read_bytes()).hexdigest()
        assert p['thumbnailSha256']==hashlib.sha256((APP/p['thumbnailSrc']).read_bytes()).hexdigest()
        hashes.append(p['sha256'])
    assert len(set(hashes))==len(hashes), 'Duplicate image bytes'
    assert all(p['context']=='reference' for p in data['photos'] if p['page'] in (1,5,12,13,14,15))
    assert all(p['page']!=32 for p in data['photos'])
    assert next(p for p in data['photos'] if p['page']==15)['capturedAt'] is None
    assert next(p for p in data['photos'] if p['page']==27)['capturedAt']=='2025-02-01'
    assert all(x.get('duplicateOf') in ids for x in data['excluded'] if x.get('duplicateOf'))
    expected={p[k] for p in data['photos'] for k in ('src','thumbnailSrc')}
    assert {str(p.relative_to(APP)) for p in DIRECTORY.glob('*.png')}==expected
    return {'validation':'passed','photos':len(ids),'eventPhotos':sum(p['context']=='event' for p in data['photos']),
            'referencePhotos':sum(p['context']=='reference' for p in data['photos']),
            'sourcePdfUnchanged':True,'contactSheets':[str(p) for p in sorted(REVIEW_DIR.glob('final-contact-*.jpg'))]}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument('--check',action='store_true');args=parser.parse_args()
    if not args.check: build()
    print(json.dumps(check(),ensure_ascii=False))
