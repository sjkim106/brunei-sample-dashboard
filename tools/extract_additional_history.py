#!/usr/bin/env python3
"""Regenerate reviewed CFE handbook and Belimbing occurrence records.

This is a curated transcription, not an OCR heuristic. The full relevant PDF
pages and endnotes were read, and the occurrence headings/dates were visually
checked. Input hashes make subsequent source changes visible. --check compares
the generated dataset with the checked-in JSON and validates event semantics.
Only a month is emitted where the source does not state a day. No map point is
created and no private house address or resident name is transcribed.
"""
from __future__ import annotations
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re

APP = Path(__file__).resolve().parents[1]
ROOT = APP.parents[1]
OUTPUT = APP / 'assets/additional-disaster-history.json'
CFE = ROOT / '원천자료/CFE-DM-DMRH-Brunei2020.pdf'
NDMC = APP / 'assets/ndmc-documents/NDMC-03.pdf'
PARENT = 'NDMC-HIST-LANDSLIDE-BELIMBING'


def metric(label, value, unit, page, note='', qualifier='exact'):
    return dict(label=label, value=value, unit=unit, page=page, note=note, qualifier=qualifier)


def action(text, page, at=None, precision=None, status='reported', note=''):
    return dict(text=text, page=page, at=at, datePrecision=precision, status=status, note=note)


def place(name, district, page, kind='village', note='', impacts=None):
    return dict(name=name, district=district, locationKind=kind, page=page,
                sourcePages=[page], impacts=impacts or [], note=note, lat=None, lng=None,
                precision='unlocated', locationBasis='원문 지명. 실제 발생 지점 좌표는 제공되지 않음.')


def event(id, title, hazard, start, end, precision, summary, districts, pages,
          locations, metrics=None, actions=None, date_note='', secondary=None,
          footnotes=None, parent=None, ordinal=None):
    source = 'NDMC-03' if parent else 'CFE-2022'
    for i, location in enumerate(locations, 1):
        location['id'] = f'{id}-LOC-{i:02d}'
    return dict(id=id, title=title, type={'flood':'홍수','wildfire':'산불·들불','landslide':'산사태'}[hazard],
                hazardCode=hazard, secondaryHazards=secondary or [], recordKind='historical_event',
                historical=True, dateStart=start, dateEnd=end, startPrecision=precision,
                endPrecision=precision, dateNote=date_note,
                summary=summary, districts=districts, status='종결 미확인',
                sourceId=source, sourcePage=pages[0], sourcePages=pages,
                sourceFootnotes=footnotes or [], citationPages=([108,109] if 120 in (footnotes or []) else [109]) if footnotes else [],
                parentId=parent, occurrenceOrdinal=ordinal, metrics=metrics or [], actions=actions or [], locations=locations)


def build_events():
    out = []
    out.append(event('CFE-HIST-FIRE-20220503', '2022년 5월 UBD 인근 산불', 'wildfire',
        '2022-05-03', '2022-05-04', 'range',
        'UBD 인근 산림에서 이틀간 진화 작업이 진행됐다. 산림 접근과 취수에 어려움이 있었고 공군 헬기가 지원했다.', [], [29],
        [place('Universiti Brunei Darussalam 인근 산림', None, 29, 'place', '본문에 구 이름이 없어 미확인으로 보존. 대학 건물 자체의 화재를 뜻하지 않음.')],
        [metric('산림 피해 면적',90,'ha',29,'약 90ha의 국유림. 정확한 경계는 제공되지 않음.','approximate'),
         metric('소방차 투입',4,'대',29), metric('사망',0,'명',29,'사망자가 보고되지 않았다는 원문 서술.')],
        [action('Rimba·Lambak Kanan 소방서와 Women Operation Unit이 소방차 4대로 진화했다.',29),
         action('왕립 브루나이 공군 헬기가 공중 살수로 진화를 지원했다.',29)],
        date_note='5월 3~4일은 원문이 명시한 진화 기간이며 최종 종결 시각은 없음.',footnotes=[120,121,122]))
    out.append(event('CFE-HIST-FLOOD-20220126', '2022년 1월 Mentiri·도심 침수', 'flood',
        '2022-01-26','2022-01-26','day',
        '1월 26일 새벽부터 계속된 폭우로 도로와 지하주차장, 식당 내부가 침수되고 출근 시간대 교통사고가 보고됐다.',[],[30],
        [place('Mentiri',None,30,note='지역 내 상업시설 지하주차장 피해. 시설명 미기재.'),
         place('Jalan Ong Sum Ping',None,30,'road'), place('Old Airport',None,30,'place')],
        date_note='발생일만 명시. 피해 종료일·정확한 사고 건수는 없음.',footnotes=[123]))
    out.append(event('CFE-HIST-FLOOD-202111', '2021년 11월 Belait 홍수·산사태', 'flood',
        '2021-11','2021-11','month',
        '11월 초 폭우로 Belait 저지대가 침수되고 산사태와 도로 유실이 발생했다. Kg Rampayoh에서 군과 공공사업 부문이 통행 복구를 지원했다.', ['Belait'],[30],
        [place('Kg Rampayoh','Belait',30)],
        actions=[action('RBLF 공병대·제3대대와 PWD가 유실 도로를 복구하고 주민 이동을 지원했다.',30),
                 action('본 도로 복구 전 통행을 위해 임시 Medium Girder Bridge와 보행 우회로를 설치했다.',30)],
        date_note='원문은 11월 초로 기술. 각 발생일은 미기재.',secondary=['landslide'],footnotes=[124]))
    out.append(event('CFE-HIST-FLOOD-202109', '2021년 9월 Tutong·Layong 홍수', 'flood',
        '2021-09','2021-09','month',
        '9월 초 폭우로 Kg Layong 일대 저지대와 주거지, 주요 도로가 침수되어 통행이 어려워졌다.',['Tutong'],[30],
        [place('Kg Layong','Tutong',30)],
        actions=[action('RBLF 제2대대가 인력과 주민 셔틀 수송을 지원했다.',30)],
        date_note='원문은 9월 초로 기술. 구체적인 발생일은 미기재.',footnotes=[125]))
    out.append(event('CFE-HIST-FLOOD-202105', '2021년 5월 Tutong·Belait 홍수·산사태', 'flood',
        '2021-05','2021-05','month',
        '5월 초 폭우로 Tutong과 Kuala Belait 일부 지역에서 침수와 산사태가 발생했다. 군과 소방 인력이 피해 지역과 모스크 주변 정리를 지원했다.', ['Tutong','Belait'],[30],
        [place('Hassanal Bolkiah Mosque','Tutong',30,'place'),
         place('Pekan Seria Mosque','Belait',30,'place','원문 Kuala Belait District를 플랫폼의 Belait 구 명칭으로 정규화.')],
        actions=[action('RBLF 제2·제3대대와 BFRD가 피해 지역 및 모스크 주변 정리 작업을 수행했다.',30)],
        date_note='원문은 5월 초로 기술. 특정 날짜는 미기재.',secondary=['landslide'],footnotes=[126]))
    out.append(event('CFE-HIST-FLOOD-202101', '2021년 1월 Tutong 홍수', 'flood',
        '2021-01','2021-01','month',
        '1월 초 폭우로 Tutong 저지대, 주거지, 주요 도로가 침수되어 접근이 차단됐다.', ['Tutong'],[30],
        [place(n,'Tutong',30) for n in ['Kg Layong','Kg Rambai','Kg Panchong']],
        actions=[action('RBLF 제2대대가 주민을 위한 인력 및 셔틀 수송을 지원했다.',30)],
        date_note='원문은 1월 초로 기술. 특정 날짜는 미기재.',footnotes=[127]))
    out.append(event('CFE-HIST-FLOOD-202011', '2020년 11월 Bukit Puan·Bukit Sawat·Kagu 홍수', 'flood',
        '2020-11','2020-11','month',
        '11월 하순 Bukit Puan, Bukit Sawat, Kg Kagu의 심한 침수로 주민이 고립되어 수송 지원이 이뤄졌다.', [],[30],
        [place(n,None,30,note='원문 해당 문단에 구 이름이 명시되지 않음.') for n in ['Bukit Puan','Bukit Sawat','Kg Kagu']],
        actions=[action('RBLF 제3대대가 고립 주민을 수송하고 경찰·소방·응급의료기관과 대응했다.',30)],
        date_note='원문은 11월 하순으로 기술. 특정 날짜는 미기재.',footnotes=[128]))
    out.append(event('CFE-HIST-FLOOD-201912', '2019년 12월 Tutong 홍수·산사태', 'flood',
        '2019-12','2019-12','month',
        '12월 전반 Tutong 홍수로 47가구와 주택 12동이 영향을 받았고 주요 도로 7개가 침수됐다. Ukong과 Lamunin에서는 산사태도 발생했다.', ['Tutong'],[30,31],
        [place(n,'Tutong',30,note=('산사태 동반 지역. 마을별 피해 주택 수는 제공되지 않음.' if n in ['Kg Ukong','Kg Lamunin'] else '마을별 피해 주택 수는 제공되지 않음.'))
         for n in ['Kg Benutan','Kg Kuala Ungar Benutan','Kg Kuala Ungar Rambai','Kg Panchong','Kg Bang Pangan','Kg Ukong','Kg Rambai','Kg Lamunin']],
        [metric('피해 가구',47,'가구',30,'7일 폭우에 따른 집계. 피해 주택 12동과 동일 단위가 아님.'),
         metric('침수 피해 주택',12,'동',30),metric('침수 도로',7,'개',30),
         metric('동반 산사태',2,'건',30,'Ukong·Lamunin. 이 통합 홍수 사례의 동반 피해이며 별도 독립 이벤트로 중복 집계하지 않음.'),
         metric('임시 대피소',8,'개소',31),metric('대피소 수용 정원',290,'명',31,'실제 대피 인원이 아닌 수용 가능 인원.')],
        [action('RBLF 제2대대가 트럭으로 일부 주민을 수송하고 경찰이 피해 지역을 순찰했다.',31),
         action('Tutong 당국이 임시 대피소 8개소를 마련하고 추가 대피 후보 시설을 지정했다.',31),
         action('당국이 보트 수송을 제공하고 JAPEM이 피해 주민에게 식량을 지원했다.',31)],
        date_note='원문은 12월 첫 2주 동안의 홍수로 기술하며 7일 폭우를 별도로 언급. 시작·종료일은 특정할 수 없음. 대피가 필요하지 않았다는 초기 피해 서술과 이후 대피소 준비를 함께 보존.',
        secondary=['landslide'],footnotes=[129]))
    out.append(event('CFE-HIST-FIRE-20190315', '2019년 3월 Brunei-Muara 산불', 'wildfire',
        '2019-03-15','2019-03-18','range',
        '건조한 날씨와 강풍 속에 Brunei-Muara 여러 지역에서 산불이 확산됐다. 161ha가 넘는 산림이 소실되었고 구릉 지형으로 물·장비 운반이 어려웠다.', ['Brunei-Muara'],[31],
        [place(n,'Brunei-Muara',31,'place') for n in ['Rimba','Tungku Link','Lambak Kanan','Berakas']],
        [metric('산림 피해 면적',161,'ha',31,'원문 more than 161 hectares. 161은 하한이며 확정 합계가 아님.','greater_than'),
         metric('소방·구조 인력',84,'명',31),metric('부상',0,'명',31,'보고된 부상 없음.')],
        [action('소방·구조 인력 84명이 진화 작업에 투입됐다.',31)],
        date_note='원문 명시 기간 3월 15~18일. 각 지역별 세부 발생일은 없음.',footnotes=[130]))
    out.append(event('CFE-HIST-FLOOD-201805', '2018년 5~6월 Tutong·Ulu Belait 홍수', 'flood',
        '2018-05','2018-06','range',
        '5월 말부터 6월 초까지 폭우·뇌우로 저지대가 침수됐다. Tutong 도로 여러 곳이 영향을 받았고 Ulu Belait에서도 주민 지원이 이뤄졌다.', ['Tutong','Belait'],[31],
        [place('Jalan Keranching','Tutong',31,'road'),place('Jalan Benutan','Tutong',31,'road','Kg Benutan 내 도로.'),
         place('Jalan Kuala Ungar/Rambai','Tutong',31,'road','Mukim Rambai.'),place('Jalan Bengkuru','Tutong',31,'road','Mukim Rambai.')]+
        [place(n,'Belait',31,note='Ulu Belait 주민 지원 지역으로 명시. 현장별 침수 깊이는 없음.') for n in ['Kg Sungai Mau','Bukit Sawat','Merangking']],
        actions=[action('BFRD가 육상·해안 순찰을 수행하고 홍수 취약 지역 주민에게 안전 유의를 안내했다.',31),
                 action('국내외 NGO가 Tutong과 Ulu Belait의 주민 지원에 참여했다.',31)],
        date_note='5월 말~6월 초. 일 단위 발생일은 원문에 없어 월 범위로 보존.',footnotes=[131]))
    out.append(event('CFE-HIST-FLOOD-20171219', '2017년 12월 Tutong·Temburong 홍수', 'flood',
        '2017-12-19','2017-12-20','range',
        '열대폭풍 Kai-Tak의 간접 영향으로 12월 19~20일 폭우·강풍이 유입되어 돌발 홍수와 산사태가 발생했다. Tutong 교통·주거지가 침수되고 Temburong 피해자 지원이 이어졌다.', ['Tutong','Temburong'],[31],
        [place('Tutong','Tutong',31,'district_display','구 수준 서술. 구 전체 피해를 의미하지 않음.',[metric('침수 깊이',0.5,'m',31,'원문 Tutong 피해 설명의 수치. 개별 관측소 계측값이 아님.')]),
         place('Temburong','Temburong',31,'district_display','12월 22일 지원 개시 지역. 구 전체 피해를 의미하지 않음.',[metric('지원 대상 피해자',100,'명',31,'원문 nearly 100. 확정 100명이 아님.','nearly')])],
        [metric('Tutong 침수 깊이',0.5,'m',31,'보고된 수위. 관측 센서 시계열이 아님.'),
         metric('Temburong 지원 대상',100,'명',31,'원문 nearly 100.','nearly')],
        [action('정부기관이 Temburong 홍수 피해자 약 100명에 대한 지원을 시작했다.',31,'2017-12-22','day')],
        date_note='19~20일은 폭우·강풍 기간. 22일은 지원 개시일이며 발생 종료일로 바꾸지 않음.',secondary=['landslide','strong_wind'],footnotes=[132]))

    out.append(event('NDMC-HIST-LANDSLIDE-BELIMBING-202008','2020년 8월 Belimbing 산사태 (1차)', 'landslide',
        '2020-08','2020-08','month','Belimbing 주거지 인근에서 첫 산사태가 보고됐다. 이후 잔해 제거와 옹벽 설치가 진행됐다.',['Brunei-Muara'],[4,8,9,10,11],
        [place('Kg Belimbing','Brunei-Muara',8,note='주택 상세주소·주민명은 공개 데이터에서 제외. 동일 장소에서 재발한 장기 사례의 1차 발생.')],
        actions=[action('BKTKS가 산사태 잔해 제거·정리 작업을 수행했다.',9,'2020-09','month','completed','8쪽은 8~9월 작업으로, 연혁4쪽과사진9쪽은9월로 명시.'),
                 action('추가 정리 작업을 수행했다.',10,'2020-10','month','completed'),
                 action('주택 소유자가 높이 7피트의 옹벽을 설치했다.',11,'2021-01','month','completed')],
        date_note='첫 발생은 2020년 8월로만 명시. 후속 작업일은 발생일에 합치지 않음.',parent=PARENT,ordinal=1))
    out.append(event('NDMC-HIST-LANDSLIDE-BELIMBING-202108','2021년 8월 Belimbing 산사태 (2차)', 'landslide',
        '2021-08','2021-08','month','폭우 기간 지반 이동이 이틀 동안 발생해 주택이 영향을 받았다. 원문은 주택 주변 산사태 높이를 9피트로 기록한다.',['Brunei-Muara'],[4,12,13,14],
        [place('Kg Belimbing','Brunei-Muara',12,note='동일 장소 장기 사례의 2차 발생. 이전 발생·후속 재발과 연결.')],
        [metric('기록된 산사태 높이',9,'ft',12,'원문 높이 서술이며 계측 시계열·사면 전체 높이가 아님.')],
        [action('BKTKS가 잔해를 제거하고 콘크리트 블록 옹벽을 설치했다.',13,'2021-08','month','completed'),
         action('거주자가 임시 거처로 이동했다.',13,'2021-09-16','day','completed','임시 거처 상세주소는 공개 데이터에서 제외.')],
        date_note='2021년 8월 중 발생. 구체적인 이틀의 날짜는 미기재.',parent=PARENT,ordinal=2))
    out.append(event('NDMC-HIST-LANDSLIDE-BELIMBING-20221227','2022년 12월 Belimbing 산사태 (3차)', 'landslide',
        '2022-12-27','2022-12-27','day','세 번째 산사태가 발생하여 주택에 영향을 미쳤다. 이후 출입·사용 제한 명령과 사면 정리·재성형 작업이 기록됐다.',['Brunei-Muara'],[4,6,15,16,17,18,19],
        [place('Kg Belimbing','Brunei-Muara',15,note='동일 장소 장기 사례의 3차 발생. 개별 주택 위치를 지도에 생성하지 않음.')],
        actions=[action('ABCi 폐쇄·사용 제한 명령이 기록됐다. 원문 간 효력 날짜는 확인이 필요하다.',15,'2022-12-27','day','reported','4·15쪽 발행 기록은 27일, 6쪽 효력 시작은 21일로 서로 다름. 발생일27일은 명확하며 임의 수정하지 않음.'),
                 action('JKR가 잔해 제거와 사면 재성형 작업을 완료했다.',16,'2023-04-26','day','completed','18쪽은 급경사·장비 접근 제약으로 정상부 일부 토사를 제거하지 못했다고 설명.')],
        date_note='발생일 12월 27일 명시. 제한 명령의 날짜 충돌은 조치 주석에 보존.',parent=PARENT,ordinal=3))
    out.append(event('NDMC-HIST-LANDSLIDE-BELIMBING-202407','2024년 7월 Belimbing 산사태 (4차)', 'landslide',
        '2024-07','2024-07','month','네 번째 산사태로 토사와 콘크리트 블록 옹벽이 영향을 받았고 주거지 인근으로 토사가 접근했다. 2025년 6월까지 후속 점검·해결방안 논의가 이어졌다.',['Brunei-Muara'],[4,5,6,20,21,22,23,24,25,26,27,29],
        [place('Kg Belimbing','Brunei-Muara',20,note='동일 장소 장기 사례의 4차 발생. 2025년 회의를 새로운 산사태 발생으로 세지 않음.')],
        actions=[action('Talian 123에 산사태 관련 신고가 접수됐다.',20,'2024-07','month'),
                 action('TD123을 통해 산사태 신고가 접수됐다.',4,'2024-08-15','day'),
                 action('현장 점검에서 산사태가 여전히 진행 중이며 블록 옹벽이 매몰된 상태를 확인했다.',4,'2024-08-20','day'),
                 action('JKR가 피해 지역의 토사·잔해를 제거했다.',21,'2024-10-15','day','completed'),
                 action('마을 책임자가 거주자의 서면 민원을 접수했다.',20,'2024-10-22','day'),
                 action('관계기관 합동 점검에서 안정 상태를 확인하고 JKR가 정기 모니터링을 수행했다.',22,'2024-12-05','day','completed'),
                 action('관계기관이 자연 기반 대안을 논의했다.',4,'2025-01-20','day'),
                 action('관계기관이 적절한 해결방안에 대해 회의했다.',26,'2025-05-17','day'),
                 action('관계기관 브리핑·회의에서 산사태 사례를 검토했다.',5,'2025-06-24','day')],
        date_note='4차 발생은 2024년 7월. 2025년 6월 24일은 후속 회의일이며 사건 종료일이 아님. 원문의 XXX 2025 종결 예상은 확정 이력에서 제외.',parent=PARENT,ordinal=4))
    return out


def validate(data):
    events = data['events']
    assert len(events) == 15
    assert len({e['id'] for e in events}) == 15
    assert Counter(e['hazardCode'] for e in events) == {'flood':9, 'wildfire':2, 'landslide':4}
    assert Counter(e['sourceId'] for e in events) == {'CFE-2022':11, 'NDMC-03':4}
    assert [e['occurrenceOrdinal'] for e in events if e['parentId']] == [1,2,3,4]
    assert {e['dateStart'] for e in events if e['parentId']} == {'2020-08','2021-08','2022-12-27','2024-07'}
    for e in events:
        assert e['dateStart'] <= e['dateEnd']
        assert re.fullmatch(r'\d{4}-\d{2}(-\d{2})?',e['dateStart'])
        if e['startPrecision'] == 'month':
            assert len(e['dateStart']) == len(e['dateEnd']) == 7
        assert e['sourcePage'] in e['sourcePages']
        assert all(a['page'] in e['sourcePages'] for a in e['actions'])
        assert all(l['lat'] is None and l['lng'] is None for l in e['locations'])
    encoded = json.dumps(data, ensure_ascii=False).lower()
    # Keep reviewed private fragments out of public source while preserving the check.
    private_checks = [
        (5, 'b8f067f3af4cd1674f5949b81a4eeca88bfa433da391ffcea203b1270d619c80'),
        (7, 'cbd31134928d15b43419159a2a7be5790b67efc8e05c3deb2a3a24e9a1158f7a'),
        (5, 'a045a60f7c60664e21a14443d879d3c5c1124aab58e18c032a893bcdc042740c'),
        (9, '5aaca0fd46a7184a8180b21a1e5b907bd2a5414e3e508268e35e8874e98fa00a'),
        (10, 'e65dce12328ad9a281c55352727517476f9c0fec97b203f81d460b8bb38af87e'),
        (11, '8373bbe74eec7c57fb48a1467889d62abbb189a06c12f9534d28bc12230e917a'),
        (6, 'c96decc5dbe6990da7d9c386784ed6b21b4cddbe16222f7b9c49ec08cc887fbd'),
    ]
    public_text = encoded
    for length, forbidden_digest in private_checks:
        assert all(
            hashlib.sha256(public_text[start:start + length].encode()).hexdigest() != forbidden_digest
            for start in range(len(public_text) - length + 1)
        ), 'Private detail leaked into public output'
    assert all(e['status'] != '종결' for e in events)
    assert len(data['groups']) == 1 and data['groups'][0]['recordKind'] == 'case_group'
    assert sum(len(e['locations']) for e in events) == 39


def build():
    events = build_events()
    inputs = [dict(path=str(p.relative_to(ROOT)),sha256=hashlib.sha256(p.read_bytes()).hexdigest()) for p in [CFE,NDMC]]
    data = {'metadata': {
        'version':1,'reviewedAt':'2026-10-01','method':'검토자가 원문 전체 관련 페이지와 주석을 읽고 발생별로 전사한 재생성 가능 데이터',
        'sources':[
            {'id':'CFE-2022','title':'Brunei Disaster Management Reference Handbook (August 2022)',
             'file':'원천자료/CFE-DM-DMRH-Brunei2020.pdf','browserFile':'assets/ndmc-documents/CFE-2022.pdf',
             'pages':120,'edition':'August 2022','sha256':inputs[0]['sha256'],
             'kind':'historical_reference','reviewedPages':[1,29,30,31,108,109],
             'note':'파일명의2020과 달리 실제 표지는2022년8월. 발행일·각주 기사일을 사건 발생일로 사용하지 않음.'},
            {'id':'NDMC-03','title':'Belimbing 산사태 장기 사례 회의자료','file':'restricted:NDMC-03',
             'browserFile':'assets/ndmc-documents/NDMC-03.pdf','fileRestricted':True,'pages':30,
             'sha256':inputs[1]['sha256'],'kind':'case_review','reviewedPages':list(range(3,30)),
             'note':'개인명·주택 및 임시거처 상세주소는 구조화 데이터에서 제외. 사건 발생4회와 이후 조치·계획을 구분.'}],
        'inputs':inputs,
        'counts':{'events':len(events),'handbookEvents':11,'landslideOccurrences':4,
                  'byHazard':dict(Counter(e['hazardCode'] for e in events)),
                  'locations':sum(len(e['locations']) for e in events),
                  'actions':sum(len(e['actions']) for e in events), 'actualIncidentCoordinates':0},
        'coverageNote':'제공된 핸드북의 2017~2022년 선별 사례11건과 Belimbing 산사태 발생4회. 브루나이 전체 재난의 완전한 목록이 아니며, 동반 산사태·지역별 피해를 별도 독립 발생으로 중복 집계하지 않음.',
        'countingRules':['발생 이벤트와 장기 사례 그룹을 더하지 않음.','피해 가구·피해 주택·대피소 수용인원·실제 대피인원을 구분.','약·초과·근사 수치 qualifier 보존.','월만 알려진 날짜에 임의 일자를 붙이지 않음.','출처 종결 기록 부재를 종결로 추정하지 않음.']},
        'events':events,
        'groups':[{'id':PARENT,'recordKind':'case_group','title':'Belimbing 산사태 장기 사례','sourceId':'NDMC-03',
                   'sourcePage':4,'sourcePages':[4,5,6,27,29], 'eventIds':[e['id'] for e in events if e['parentId']],
                   'status':'종결 미확인','lastReviewedAt':'2025-06-24',
                   'note':'4회 발생을 묶는 관리 단위. 별도 발생으로 가산하지 않음. 5쪽의 XXX 2025는 종결 예상으로 확정 종결 기록이 아님.',
                   'followUps':[
                       {'text':'정리·토사 제거 공사는 견적·평가와 JKR 승인 대기 상태이며 착수 예정만 제시됨.','page':27,'status':'pending','at':None},
                       {'text':'인접 주택의 안전 확인 및 폐쇄명령 해제 사실이 보고됨. 정확한 날짜는 없어 발생4회 중 하나에 임의 배정하지 않음.','page':27,'status':'reported','at':None},
                       {'text':'식재·계단식 사면 등 완화 대안은 기술 검토가 필요한 제안으로 제시됨.','page':29,'status':'proposed','at':None}
                   ]}]}
    validate(data)
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    data=build()
    text=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    if args.check:
        assert OUTPUT.exists() and OUTPUT.read_text()==text, 'Regenerate additional-disaster-history.json'
    else:
        OUTPUT.write_text(text)
    print(json.dumps({'result':'checked' if args.check else 'written','counts':data['metadata']['counts']},ensure_ascii=False))

if __name__ == '__main__':
    main()
