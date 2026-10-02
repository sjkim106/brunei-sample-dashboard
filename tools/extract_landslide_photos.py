#!/usr/bin/env python3
"""Extract reviewed NDMC-03 photo crops without synthesizing or retouching images.

Uses embedded PDF rasters, cropped to the reviewed visible photo rectangles.
Separate PDF headings, private address labels, names and vector annotations are
not composited onto the photographs. Non-photo pages and repeated photos are
listed in excluded. --check recomputes bytes and verifies the saved manifest.
Run with bundled Python (pypdf, pdfplumber, Pillow).
"""
from __future__ import annotations
import argparse, hashlib, io, json
from pathlib import Path
from collections import Counter
from PIL import Image, ImageDraw
from pypdf import PdfReader
import pdfplumber

APP=Path(__file__).resolve().parents[1]
PDF=APP/'assets/ndmc-documents/NDMC-03.pdf'
DEST=APP/'assets/disaster-photos/landslide'
OUTPUT=APP/'assets/disaster-photos-landslide.json'
GROUP='NDMC-HIST-LANDSLIDE-BELIMBING'
EVENTS={1:GROUP+'-202008',2:GROUP+'-202108',3:GROUP+'-20221227',4:GROUP+'-202407'}
# page, image array index, bbox override in PDF points; None = embedded bounds.
# All photo rectangles were checked against a render of the complete page.
SPECS=[]
def add(page,image_no,ordinal,caption,source,at=None,precision=None,box=None,pages=None,note=''):
    SPECS.append(dict(page=page,image_no=image_no,ordinal=ordinal,caption=caption,source=source,
                      at=at,precision=precision,box=box,pages=pages or [page],note=note))

for i in [1,0,2]:
 add(8,i,1,'첫 산사태 관련 현장·정리 작업' if i==2 else '첫 산사태 발생 당시 현장','Ogos 2020 - Kejadian Pertama Tanah Susur dilaporkan',
     '2020-08','month',note='발생 월을 명시한 사진 구간. 촬영 일자는 없음.')
# Use the repeated September cleanup photos on page 9, where they are less clipped.
for i in range(5):
 add(9,i,1,'2020년 9월 산사태 잔해 정리',
     'Kerja-kerja pembersihan dilaksanakan pada September 2020', '2020-09','month',
     pages=[8,9] if i in [2,4] else [9],
     box=[230.62,68.33,443.70,223.17] if i==2 else None,
     note='같은 사진의 반복 수록은 sourcePages에 보존. 작업 월은 캡션 근거.')
for i in [4,0,1,3,2]:
 add(10,i,1,'2020년 10월 후속 정리 현장',
     'Kerja-kerja pembersihan dilaksanakan pada Oktober 2020','2020-10','month')
# Page 11 embeds four photographs as one transparent raster; split the visible cells.
for box in [[46.86,71.09,253.7,226.1],[271.2,71.09,476.56,226.1],
            [46.86,243.6,253.7,398.13],[271.2,243.6,476.56,398.13]]:
 add(11,0,1,'2021년 1월 옹벽 설치 후 현장',
     'Kerja-kerja pemasangan dinding penahan konkrit. Gambar diambil pada Januari 2021',
     '2021-01','month',box=box,note='하나의 합성 배열로 수록된 원본 네 사진을 각각 분리. 새 이미지를 합성하지 않음.')
for i in [0,2,1,4,3]:
 add(12,i,2,'2021년 8월 두 번째 산사태 현장','Keadaan tapak pada Ogos 2021',
     '2021-08','month',box=[244.45,238.42,461.06,400.88] if i==4 else None,
     note='폭우 중 이틀간 지반 이동이 있었다는 해당 페이지 설명에 연결.')
for i in [0,1]:
 add(13,i,2,'2021년 8월 잔해 제거 작업',
     'Kerja-kerja pembersihan sedang dilaksanakan pada Ogos 2021',
     '2021-08','month',box=[280.87,73.59,505.0,221.31] if i==1 else None)
for i in [1,0]:
 add(14,i,2,'두 번째 산사태 이후 콘크리트 블록 옹벽',
     'Pemasangan dinding penahan batu (concrete block)',
     None,None,pages=[13,14],note='13쪽의 2차 발생 후 공사 구간에 연결된 동일 사진. 개별 촬영일 미기재.')
for i in [0,1]:
 add(15,i,3,'2022년 12월 27일 세 번째 산사태',
     'Gambar kejadian tanah susur pada 27/12/2022','2022-12-27','day')
for i in [0,1]:
 add(16,i,3,'세 번째 산사태 이후 토사 제거 작업',
     'Kerja-kerja pembuangan serpihan tanah sedang dilaksanakan',
     None,None,box=[236.18,66.17,539.59,237.27] if i==1 else None,
     note='완료일 2023-04-26을 설명하는 구간의 작업 중 사진. 개별 촬영일은 미기재.')
add(17,0,3,'2023년 4월 토사 제거 후 현장',
    'Selepas kerja-kerja pembuangan serpihan tanah dilaksanakan pada April 2023',
    '2023-04','month',pages=[16,17])
for i in [1,0]:
 add(18,i,None,'토사 정리 후 사면과 블록 옹벽',
     'Keadaan cerun setelah kerja-kerja pembersihan siap dilaksanakan',
     note='원문에 촬영일과 발생 회차가 명시되지 않아 같은 장소의 참고 사진으로만 연결. PDF의 주택번호 주석은 추출하지 않음.')
add(19,0,None,'정리 후 주거지 주변 상태',
    'Keadaan kawasan rumah selepas kerja-kerja pembersihan dan pembuangan tanah',
    note='촬영일·발생 회차 미기재. PDF의 주택번호와 경계 설명은 사진 래스터에 합성하지 않음.')
for i in [1,2,0,3]:
 add(20,i,4,'네 번째 산사태의 토사·옹벽 영향',
     'Julai 2024 - Tanah Susur ke-4 terjadi; Sistem blok konkrit terjejas oleh serpihan tanah susur',
     pages=[20,21] if i in [1,2] else [20],
     note='4차 발생은 2024년 7월. 페이지에 8월 20일 상태 설명이 있으나 각 사진 촬영일은 특정하지 않음. 일부 사진은 21쪽에도 재압축되어 반복 수록.')
add(21,2,4,'2024년 10월 정리 후 현장',
    'Keadaan tanah susur setelah pembuangan serpihan tanah siap dilaksanakan pada 15.10.24',
    note='10월 15일은 정리 완료일. 사진 촬영일은 미기재.')
for i in [3,4]:
 add(21,i,4,'2024년 12월 5일 현장 상태','Keadaan tapak pada 05.12.24','2024-12-05','day')
for i in [0,1]:
 add(22,i,4,'2024년 12월 5일 합동 점검 현장',
     'Gambar tinjauan pada 5 Disember 2024 bersama JDBM, BKTKS, NDMC & ABCi',
     '2024-12-05','day',box=[101.16,62.34,360.93,374.26] if i==0 else None,
     note='사진을 가리키는 PDF 도형·화살표는 합성하지 않고 사진 자체를 추출.')
add(23,1,4,'후속 점검 구간의 주거지·옹벽',
    'Konkrit Blok',None,None,
    note='12월 5일 점검 사진이 수록된 페이지의 현장 사진. 이 사진에는 촬영일이 개별 표기되지 않음. 주택번호 주석 제외.')
add(23,2,4,'2024년 12월 5일 정리된 사면',
    'Gambar pada 5hb Disember 2024 yang mana kawasan terjejas tanah susur telah dibersihkan',
    '2024-12-05','day',box=[426.77,103.5,700.0,296.25],
    note='원문 페이지에 보이는 사진 창 영역만 추출. 페이지 밖 이미지 영역은 포함하지 않음.')
add(24,0,4,'2025년 1월 9일 현장 전경','Keadaan tapak pada 09 Januari 2025','2025-01-09','day')
for i in [1,0]:
 add(25,i,4,'2025년 1월 9일 사면·주거지 상태','Keadaan tapak pada 09 Januari 2025','2025-01-09','day')
for i in [0,1]:
 add(26,i,None,'2025년 5월 17일 관계기관 후속 회의',
     'Perbincangan Kes Tanah Susur Kg Belimbing pada 17 Mei 2025',
     '2025-05-17','day',note='같은 장기 사례의 회의 기록. 현장 피해 사진이나 새 발생으로 분류하지 않음.')

EXCLUDED=[
 {'pages':[1,2,4,5,6,7,27,28,29,30], 'reason':'로고·장식·연혁 아이콘·표·공문·제안문 및 사진이 아닌 페이지. 28쪽은 문서 촬영본으로 현장 사진에서 제외.'},
 {'pages':[3,6], 'reason':'위치 안내 지도·위성 지도는 현장 사진이 아니므로 제외.'},
 {'page':8,'imageIndices':[4,5], 'sourcePages':[8,9], 'reason':'9쪽에 같은 정리 사진이 반복 수록. 9쪽의 더 완전한 사진 영역 사용.'},
 {'page':13,'imageIndices':[3,4], 'sourcePages':[13,14], 'reason':'14쪽에 같은 옹벽 사진이 더 완전하게 수록. 14쪽 사용.'},
 {'page':16,'imageIndices':[3], 'sourcePages':[16,17], 'reason':'17쪽에 같은 정리 후 사진이 크게 수록. 17쪽 사용.'},
 {'page':21,'imageIndices':[0,1], 'sourcePages':[20,21], 'reason':'20쪽과 동일한 사진을 다른 해상도로 반복 수록. 전경을 대조하여 20쪽 사진만 사용.'},
 {'pages':[23,29], 'imageIndices':[0], 'reason':'사진 객체가 페이지 밖에 있어 원문 페이지에서 보이지 않음.'}
]


def png_bytes(im):
    result=io.BytesIO();im.save(result,format='PNG',optimize=True);return result.getvalue()


def build(check=False):
    reader=PdfReader(PDF);outputs={};photos=[];page_indexes=Counter()
    with pdfplumber.open(PDF) as geometry:
        for spec in SPECS:
            p=spec['page'];idx=spec['image_no'];page=geometry.pages[p-1]
            obj=page.images[idx];raster=reader.pages[p-1].images[idx]
            assert raster.indirect_reference.idnum==obj['stream'].objid,(p,idx,'image object mismatch')
            original=[obj['x0'],obj['top'],obj['x1'],obj['bottom']]
            box=spec['box'] or original
            box=[max(0,box[0]),max(0,box[1]),min(page.width,box[2]),min(page.height,box[3])]
            assert box[0]<box[2] and box[1]<box[3]
            assert all(a-0.05<=b<=c+0.05 for a,b,c in [(original[0],box[0],original[2]),(original[1],box[1],original[3]),(original[0],box[2],original[2]),(original[1],box[3],original[3])]),(p,idx,box,original)
            image=raster.image.copy().convert('RGBA')
            iw,ih=image.size
            pixel_box=[round((box[0]-original[0])/(original[2]-original[0])*iw),
                       round((box[1]-original[1])/(original[3]-original[1])*ih),
                       round((box[2]-original[0])/(original[2]-original[0])*iw),
                       round((box[3]-original[1])/(original[3]-original[1])*ih)]
            image=image.crop(pixel_box)
            white=Image.new('RGBA',image.size,'white');white.alpha_composite(image);image=white.convert('RGB')
            image.thumbnail((1280,1280),Image.Resampling.LANCZOS)
            page_indexes[p]+=1;number=page_indexes[p];id=f'NDMC-03-P{p:02d}-{number:02d}'
            dest=DEST/f'{id}.png';thumb_dest=DEST/f'{id}-thumb.png'
            data=png_bytes(image);outputs[dest]=data
            thumb=image.copy();thumb.thumbnail((400,400),Image.Resampling.LANCZOS);outputs[thumb_dest]=png_bytes(thumb)
            ordinal=spec['ordinal'];note=spec['note']
            explicit_photo_date = p in [11,12,15,21,22,23,24,25] and spec['at'] is not None and not (p==12 and number>=3)
            if spec['at'] and not explicit_photo_date:
                note += ' 원문 문맥 날짜 '+spec['at']+'는 발생·작업·회의 기준이며 개별 촬영일로 확정하지 않음.'
            photos.append(dict(id=id,sourceId='NDMC-03',page=p,index=number,
                sourcePages=spec['pages'],src=str(dest.relative_to(APP)),thumbnailSrc=str(thumb_dest.relative_to(APP)),
                width=image.width,height=image.height,captionKo=spec['caption'],sourceCaption=spec['source'],
                locationName='Kg Belimbing',capturedAt=spec['at'] if explicit_photo_date else None,
                datePrecision=spec['precision'] if explicit_photo_date else None,
                captionDate=spec['at'],captionDatePrecision=spec['precision'],
                dateBasis='사진·현장 상태 날짜를 명시한 원문 캡션' if explicit_photo_date else '개별 촬영일 미확인. 원문 발생·작업·회의 문맥 날짜는 captionDate로 구분.',
                eventIds=[EVENTS[ordinal]] if ordinal else [],reportIds=[],groupIds=[GROUP] if not ordinal else [],
                context='event' if ordinal else 'group',relationshipNote=note or '원문 날짜·캡션과 해당 발생의 연혁을 대조하여 연결.',
                crop={'bbox':[round(x,4) for x in box],'coordinateSystem':'pdf_points_top_left'},
                extraction={'method':'embedded_raster_crop','pdfObjectId':obj['stream'].objid,'rasterPixelBox':pixel_box,
                            'note':'PDF에 배치된 원본 사진의 보이는 영역만 추출. 별도 글자·도형 주석을 합성하지 않음.'},
                sha256=hashlib.sha256(data).hexdigest()))
    manifest={'version':'1','sourceId':'NDMC-03','sourceSha256':hashlib.sha256(PDF.read_bytes()).hexdigest(),
              'photos':photos,'excluded':EXCLUDED,
              'counts':{'photos':len(photos),'byContext':dict(Counter(x['context'] for x in photos)),
                        'byEvent':dict(Counter(e for x in photos for e in x['eventIds']))}}
    encoded=json.dumps(manifest,ensure_ascii=False,indent=2)+'\n'
    # Repeated pages and source context are evidence, not additional photo records.
    assert len({x['id'] for x in photos})==len(photos)
    for x in photos:
        assert x['page'] in x['sourcePages'] and 0<max(x['width'],x['height'])<=1280
        assert (x['context']=='event')==bool(x['eventIds'])
        assert not x['capturedAt'] or x['datePrecision'] in ['day','month']
        # Keep reviewed private fragments out of public source while preserving the check.
        private_checks = [
            (9, '5aaca0fd46a7184a8180b21a1e5b907bd2a5414e3e508268e35e8874e98fa00a'),
            (7, 'cbd31134928d15b43419159a2a7be5790b67efc8e05c3deb2a3a24e9a1158f7a'),
            (5, 'b8f067f3af4cd1674f5949b81a4eeca88bfa433da391ffcea203b1270d619c80'),
            (8, 'eaedfa5f98b2292aab32bc6ba333f16b4f0e10142fdca9a93a70f20be4907364'),
            (5, '571da0d7d7a70cd4ac452287016424d6eb1b7ca415711e0ce79590cb0aac21c7'),
            (7, '883af84eb380684e9467b241be302a6743d84416a87e786139ba4f76588b8d30'),
        ]
        public_text = (x['sourceCaption'] + x['captionKo']).lower()
        for length, forbidden_digest in private_checks:
            assert all(
                hashlib.sha256(public_text[start:start + length].encode()).hexdigest() != forbidden_digest
                for start in range(len(public_text) - length + 1)
            ), 'Private detail leaked into public output'
    if check:
        assert OUTPUT.read_text()==encoded,'Photo manifest is stale'
        for path,data in outputs.items():
            assert path.exists() and path.read_bytes()==data,f'Missing or changed photo: {path.name}'
    else:
        DEST.mkdir(parents=True,exist_ok=True)
        for previous in DEST.glob('NDMC-03-*.png'):
            if previous not in outputs: previous.unlink()
        for path,data in outputs.items():path.write_bytes(data)
        OUTPUT.write_text(encoded)
    print(json.dumps({'check':check,**manifest['counts']},ensure_ascii=False))
    return manifest


def contact_sheets(manifest):
    # Review artifacts stay outside the source tree. Labels are only review IDs.
    dest=Path('/private/tmp/brunei-landslide-photo-review');dest.mkdir(exist_ok=True)
    photos=manifest['photos']
    for start in range(0,len(photos),12):
        subset=photos[start:start+12];sheet=Image.new('RGB',(1280,1120),'#eeeeee');draw=ImageDraw.Draw(sheet)
        for i,photo in enumerate(subset):
            x=(i%4)*320;y=(i//4)*370
            img=Image.open(APP/photo['src']);img.thumbnail((312,324))
            sheet.paste(img,(x+(320-img.width)//2,y+42))
            draw.text((x+5,y+5),photo['id'],fill='black')
            draw.text((x+5,y+21),f"{photo['context']} | {photo['capturedAt'] or 'date unknown'}",fill='black')
        sheet.save(dest/f'photos-{start//12+1}.jpg',quality=90)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--check',action='store_true');parser.add_argument('--contact-sheet',action='store_true');args=parser.parse_args()
    manifest=build(args.check)
    if args.contact_sheet:contact_sheets(manifest)
