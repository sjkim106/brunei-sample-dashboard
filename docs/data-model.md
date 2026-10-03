# BRUNEI 구현용 데이터 모델 · API 계약

작성일: 2026-10-03
상태: 구현 설계. 이 문서와 DDL은 데이터베이스가 배포되었거나 API가 연결되었다는 뜻이 아니다.

> 이 문서는 [기존 설계](design.md)를 보존하면서 **데이터 저장 구조, 무결성, API 계약** 부분을 구체화하고 우선 적용한다. 기존 문서의 화면 목적·운영 원칙은 유지한다. 프런트엔드 전환은 별도 작업이며 현재 예시 데이터와 외부 기상 모델 자료를 실제 운영 데이터로 바꾸지 않는다.

관련 산출물:

- [PostgreSQL/PostGIS 초기 스키마](../database/migrations/001_initial.sql)
- [OpenAPI 3.1 계약](api-contract.yaml)
- 참조 코드: `operations.js`, `event-reports.js`, `disaster-history.js`, `river-sensor-layer.js`, `weather-live.js`, `v2-analysis.js`
- 원천 집계: `assets/disaster-history.json`, `assets/water-analysis-source.json`, GIS GeoJSON과 메타데이터

## 1. 구현 원칙

1. 재난 이벤트 하나에 신고 여러 개를 연결한다. 신고의 처리 완료는 부모 이벤트의 종결이 아니다.
2. 화면의 현재 상태는 마지막 버전에서 읽는다. 원본, 이전 버전, 기관 조치, 신고 처리 결과는 덮어쓰지 않는다.
3. 과거 문서에 현재 상태나 종결일이 없으면 `unknown`과 `null`을 저장한다. 이관 시각을 발생 시각으로 쓰지 않는다.
4. 원천 문서, 변환기 버전, 원본 ID, 페이지·행·레이어·FID를 보존한다. 같은 원천을 다시 이관해도 중복 이벤트를 만들지 않는다.
5. 좌표, 시각, 피해량, 관측값에는 근거와 정밀도를 함께 둔다. 미상 값은 0으로 바꾸지 않는다.
6. 예시(`dataMode=example`)와 운영(`operational`) 데이터는 기본 집계부터 분리한다. 원천이 과거 자료라는 사실은 `origin=historical_import`로 별도 표현한다.
7. 이벤트 담당자가 기관 경계를 넘어 조회하거나 종결하지 못하도록 API가 권한을 확인한다. 클라이언트가 보낸 actor·기관 권한을 신뢰하지 않는다.

## 2. 현재 자료의 기준 수량

초기 이관 검증에서 다음 수량을 각각 확인한다. 여러 1:N 테이블을 한 번에 JOIN한 뒤 COUNT하면 중복 배수가 생기므로 각 집계를 독립적으로 계산한다.

| 대상 | 기준 | 집계 의미 |
|---|---:|---|
| 재난 발생 이벤트 | 17 | 침수 10, 강풍 1, 산사태 4, 산불 2 |
| 재난 신고 | 82 | `NDMC-HIST-WIND-20240830` 강풍 이벤트의 신고 |
| 원문 기관 조치 | 45 | 이벤트 차원의 기관 조치, 신고 처리 결과와 별도 |
| 원문 신고 처리 기록 | 82 | 신고별 source outcome, 추가 처리 이력 개수와 별도 |
| 장소 참조 행 | 145 | 실제 피해 장소의 고유 개수나 실측 좌표 개수가 아님 |
| 확인된 실제 사고 좌표 | 0 | 현재 역사 자료 기준 |
| 장기 사례 그룹 / 예방 계획 | 1 / 1 | 발생 이벤트 17건에 포함하지 않음 |
| 원문 추출 사진 | 111 | 연결 근거를 검토할 대상, 신고 82건에 자동 배분하지 않음 |
| 수도 시설 | 4,626 | 배관 2,825 + 연결관 207 + 밸브 897 + 소화전 691 + 저수시설 6 |
| 과거 누수 이력 / 원천 급수구역 | 11 / 3 | 시설 수와 분리; 누수 원문 상태 repaired 8, Pending 3 |
| 행정구역 | District 4 / Mukim 39 | GADM 4.1: Brunei-Muara 18, Belait 8, Tutong 8, Temburong 5 Mukim |
| 예시 하천 / 관측소 | 4 / 8 | 실제 센서 연동으로 표시하지 않음 |

`historical_event_counts` 뷰는 이벤트별 `reports`, `source_event_actions`, `source_report_outcomes`를 분리한다. `source_report_outcomes`는 `source_outcome`이 있는 고유 신고 수이다. 이후 운영 처리 기록을 추가해도 초기 원문 집계는 82를 유지한다. 기관 조치 정정은 `supersedes_id`로 연결하고 원문 루트 45건을 기준으로 집계한다. 화면의 현재 조치 목록은 정정된 최신 내용을 투영한다.

## 3. 논리 구조

```mermaid
erDiagram
    EVENTS ||--|{ EVENT_VERSIONS : revisions
    EVENTS ||--o{ REPORTS : contains
    REPORTS ||--|{ REPORT_UPDATES : revisions
    EVENTS ||--o{ EVENT_ACTIONS : institutional_actions
    EVENTS ||--o{ TASKS : work
    TASKS ||--|{ TASK_UPDATES : revisions
    EVENTS ||--o{ SOP_RUNS : executes
    SOP_VERSIONS ||--|{ SOP_STEP_DEFINITIONS : defines
    SOP_RUNS ||--|{ SOP_RUN_STEPS : snapshots
    SOP_RUN_STEPS ||--o{ SOP_STEP_UPDATES : submissions_reviews
    EVENTS ||--o{ IMPACT_SNAPSHOTS : estimates
    EVENTS ||--o{ EVENT_LOCATIONS : evidence
    SOURCE_VERSIONS ||--o{ SOURCE_RECORDS : provenance
    SENSOR_CHANNELS ||--o{ OBSERVATION_KEYS : measures
    OBSERVATION_KEYS ||--|{ OBSERVATION_REVISIONS : corrections
    FORECAST_RUNS ||--o{ FORECAST_VALUES : predicts
```

### 3.1 공통 식별자와 TypeScript 경계

외부 API는 UUID `id`를 참조한다. `publicId`는 기존 문자열 업무 번호를 유지한다. 예를 들어 `NDMC-WIND-20240830-R001`은 신고 `publicId`이며 UUID로 변환해 원문을 잃지 않는다. 화면 라벨 번역은 이 코드와 상태 enum을 바꾸지 않는다.

```ts
type Domain = 'disaster' | 'water';
type Origin = 'manual' | 'external_ingestion' | 'historical_import';
type DataMode = 'operational' | 'example';
type EventStatus = 'unknown' | 'received' | 'responding'
  | 'review_pending' | 'closure_pending' | 'closed';
type TimePrecision = 'unknown' | 'year' | 'month' | 'day' | 'minute' | 'second' | 'range';
interface TimeAssertion {
  precision: TimePrecision;
  dateStart: string | null;
  dateEndExclusive: string | null;
  instant: string | null;
  endInstantExclusive: string | null;
  timeZone: 'Asia/Brunei' | 'UTC';
  rawText: string | null;
  sourceRecordId: string | null;
}
interface EventSummary {
  id: string; publicId: string; domain: Domain; origin: Origin;
  dataMode: DataMode; version: number; typeCode: string;
  title: string; status: EventStatus; occurrenceTime: TimeAssertion | null;
}
interface ReportSummary {
  id: string; eventId: string; publicId: string; version: number;
  processingStatus: 'unknown' | 'received' | 'responding' | 'completed';
}
```

React의 `src/data/event-repository.js`는 서버 이관 전 읽기 모델이다. `publicId`와 `eventPublicId`로 기존 번호를 보존하고 `databaseId`·`version`은 서버 발급 전 `null`로 둔다. 원문 날짜와 정밀도는 보존하며 확정되지 않은 시각을 만들어 넣지 않는다. 이 읽기 모델을 서버의 UUID 기반 요청 DTO로 그대로 전송하지 않는다. 실제 API 연결 시 UUID 매핑과 정규화 날짜 구간을 서버 이관기로 확정한다.

API 숫자 `version`은 JavaScript safe integer 범위로 제한한다. DB는 bigint를 사용한다. 입력 DTO와 조회 DTO를 분리하며 `actorId`, `createdAt`, `recordedAt`, `version`은 서버가 생성한다. API가 없는 초기 React 화면은 adapter가 이 경계를 지키고 localStorage를 서버 저장 성공으로 표시하지 않는다.

기존 설계의 사용자 중심 `incident`와 기존 `/incidents` 제안은 이 계약의 `/events`에 대응한다. 외부 공급자가 보내는 operational event는 외부 레코드로 먼저 이관한 뒤 검토된 사용자 이벤트에 연결한다. 외부 알림 하나당 사용자 이벤트 하나를 자동 생성하지 않는다.

### 3.2 이벤트·신고·조치·작업

| 테이블 | 저장 역할 | 갱신 방식 |
|---|---|---|
| `events` | UUID, 업무 번호, domain, origin, data mode | 정체성 불변 |
| `event_versions` | 제목, 분류, 현재 상태, 담당, 발생 시각, 종결 검토 | 완전한 다음 스냅샷 INSERT |
| `reports` | 재난 이벤트에 속한 신고 ID와 원문 신고 번호 | 부모 불변 |
| `report_updates` | 신고 내용, 접수·발생·처리 시각, 처리 상태·결과 | 완전한 다음 스냅샷 INSERT |
| `event_actions` | 원문 기관 조치 또는 운영 조치 | 추가, 정정은 `supersedes_id` |
| `tasks` / `task_updates` | 담당 기관·담당자·기한·필수 여부와 검토된 결과 | 작업 정체성 + 상태 이력 |
| `impact_snapshots` / `impact_items` | 특정 기준 시점·범위의 피해 주장 | 새 스냅샷; 이전 기록 유지 |
| `reference_records` | 예방 계획, 장기 사례, 정책, 절차 | 발생 이벤트와 별도 참조 |

`reports(event_id, parent_domain)`는 반드시 `disaster` 이벤트를 참조한다. 수도 작업은 이벤트 조치·작업·시설 연결로 관리한다. 신고 상세에서 추가하는 조치·작업·사진·위치·SOP 작업 연결에는 `(report_id, event_id)` 또는 `(task_id, event_id)` 복합 FK를 사용한다. 다른 이벤트의 신고·작업을 교차 연결하면 DB가 거부한다.

신고의 부모 변경·삭제 API는 현재 범위에 없다. 잘못 연결한 신고는 권한 있는 검토자가 원문 근거를 남긴 정정 절차를 설계한 뒤 이관해야 한다. 단순 UPDATE나 새 ID 중복 이관으로 처리하지 않는다.

### 3.3 상태와 종결

신규 수동/외부 이벤트는 `received`, 역사 이관은 `unknown`으로 시작한다. 역사 자료의 Pending 같은 원문 표현은 조치의 `source_status` 또는 raw 필드에 보존하고 현재 운영 상태로 대입하지 않는다.

허용 전이:

- `unknown → received | responding`: 현재 상태 확인을 거쳐 운영에 편입.
- `received → responding → review_pending → closure_pending → closed`.
- 검토 중 보완은 `review_pending → responding`, `closure_pending → responding | review_pending`.
- 동일 상태의 메타데이터 수정은 다음 버전과 사유를 남긴다.
- 종결 후 다시 대응할 사건은 `event_relations(recurrence/related)`로 새 이벤트를 연결한다.

`report_updates.processing_status=completed`는 부모 상태를 갱신하지 않는다. `event_actions.source_status=completed`도 현재 이벤트의 종결 증거가 아니다.

종결 명령은 하나의 트랜잭션에서 다음을 검사한다.

1. 부모 이벤트를 잠그고 요청 ETag의 버전을 확인한다.
2. 이벤트가 `closure_pending`이고 승인자가 해당 기관의 reviewer/supervisor 범위를 갖는지 확인한다.
3. 필수 작업이 모두 `completed` 또는 사유가 있는 `waived`인지 확인한다.
4. 승인된 SOP 실행이 하나 이상 있고 각 실행의 필수 단계가 모두 완료 또는 면제인지 확인한다.
5. 미완료/미상 신고가 있으면 후속 처리 주체·이관 또는 보존 사유를 `remainingReportDisposition`에 명시한다. 해당 신고가 만든 필수 작업의 미완료는 여전히 종결을 막는다.
6. 현재 이벤트 버전을 기준으로 승인 검토를 추가하고 다음 이벤트 버전을 `closed`로 추가한다.
7. 같은 command ID의 감사 기록과 outbox를 추가한다.

새 작업 추가와 종결은 같은 부모 행을 먼저 잠근다. 종결 확인 직후 다른 트랜잭션이 미완료 작업을 넣는 경쟁을 막는다. 종결 후 신규 신고와 처리 진행은 차단한다. 원문 조치·피해·신고 정정 이력을 추가할 수 있지만 새 대응 작업/SOP는 연결 이벤트에 생성한다. 종결된 이벤트 자체의 메타데이터 정정 명령은 현재 API 범위에서 제외한다. 이를 추가할 때는 종결 검토와 연결된 별도 정정 명령을 구현해야 한다.

## 4. SOP 실행 계약

- `sop_templates → sop_versions → sop_step_definitions`로 절차 정의를 버전 관리한다. 승인 버전은 승인자·승인 시각·정의 SHA256을 갖는다.
- 초안 수정도 새 버전을 만든다. 승인 발행은 새 승인 버전과 전체 단계/선행관계를 한 트랜잭션에 추가한다. 사용된 버전에는 단계나 선행관계를 나중에 추가할 수 없다.
- 실행은 정확한 `sop_version_id`에 고정하며 trigger가 해당 버전의 모든 단계를 복제 연결한다. 실행 중 절차를 바꿔 과거 완료 기록의 의미를 바꾸지 않는다.
- 선행 단계의 position은 후행 단계보다 작아야 한다. 이 제약으로 순환 의존을 금지한다.
- 단계 흐름은 미시작 → `in_progress → submitted → completed`이고 검토 보완은 `submitted → revision_requested → in_progress`이다.
- 제출에는 결과 텍스트, 요구 체크 항목의 true 값, 최소 증거 개수가 필요하다. 증거와 제출은 같은 트랜잭션에서 추가한다.
- 검토는 최신 제출을 명시적으로 참조한다. 제출자와 검토자는 달라야 한다. 완료/면제 단계는 다시 수정하지 않는다.
- 면제는 API가 supervisor 권한을 검사하고 이유를 요구한다. DB는 결과 텍스트, 이력, 부모 연결을 검사하지만 역할 정책 자체는 API 책임이다.
- 증거는 해당 이벤트에 연결되어 개인정보 검토가 승인된 media만 사용한다. 원문 사진의 단순 그룹 참조는 작업 수행 증거로 인정할지 별도 검토한다.
- 일반 작업도 pending으로 시작해 in_progress, submitted, 독립 검토 후 completed가 된다. 면제에는 검토자와 결과가 필요하다.

단계 완료와 이벤트 종결은 별도 명령이다. 마지막 단계가 완료되어도 자동 종결하지 않는다.

## 5. 원문 출처·이관·시각

### 5.1 출처와 재이관

`source_datasets`는 논리 자료, `source_versions`는 SHA256으로 식별한 불변 파일/응답, `source_records`는 원문 레코드이다. 문서 object key는 공개 URL이 아니다. NDMC-01 예시는 44페이지 문서이며 SHA256은 `b4abd240531d43f7d60fffe8ded465091800638f55d9edbb7e4d618f22823507`이다. 실제 이관은 파일 해시를 다시 검사한다.

이관 순서:

1. 원본을 비공개 object storage에 저장하고 해시·MIME·크기·취득 시각·공급자·사용 조건을 기록한다.
2. `(dataset, sha256)`로 source version을 식별한다. 이관 명령은 `(sourceVersionId, Idempotency-Key)`로 중복을 막는다.
3. 레코드는 `(sourceVersionId, externalId, recordSha256)`로 식별한다. 원문 페이지/행 또는 GIS 레이어+FID를 보존한다.
4. 같은 external ID의 payload가 달라지면 임의 병합하지 않고 변경 검토·격리 사유를 남긴다. 새 source version 또는 검토된 정정으로 반영한다.
5. 파싱 결과, 격리 건수, 변환기 버전, 좌표 변환 방법, 필드별 quality issue를 기록한다.
6. 역사 이벤트 최초 상태는 unknown, 원문 신고 처리 기록은 `kind=source_outcome`으로 추가한다. 각각 원문 레코드 FK를 가진다.
7. 17/82/45/82 및 GIS 수량 검증을 통과한 뒤 이관 결과를 accepted로 마감한다. 실패 원문을 조용히 버리지 않는다.

원문 기록 ID가 없는 경우 importer가 파일 해시+페이지+행+레코드 구분자로 안정적인 external ID를 생성하고 알고리즘을 manifest에 기록한다. 매 실행마다 무작위 ID로 재이관하지 않는다. 내부 UUID는 최초 이관 이후 유지한다. 이벤트/신고의 최초 source_record_id에는 부분 UNIQUE 인덱스가 있어 같은 원문 레코드가 두 정체성으로 이관되는 것을 막는다.

### 5.2 시간 정밀도

DB 시점은 `timestamptz`로 저장하고 API 시점은 UTC `Z` 형식으로 출력한다. 사용자 표시는 `Asia/Brunei` BNT(UTC+08:00)로 변환한다. 브라우저 장치의 로컬 시간대에 의존하지 않는다. SQL 세션은 UTC로 설정한다.

`time_assertions`는 원문 정밀도를 보존한다.

| precision | 저장 예 | 의미 |
|---|---|---|
| unknown | 모든 정규화 값 null, rawText 유지 | 확인된 시각 없음 |
| year | 2024-01-01 ~ 2025-01-01 미포함 | 2024년 중 발생 |
| month | 2024-08-01 ~ 2024-09-01 미포함 | 2024년 8월 |
| day | 2024-08-30 ~ 2024-08-31 미포함 | 현지 날짜만 확인 |
| minute | UTC instant, 초=0 | 분 단위까지 확인 |
| second | UTC instant | 초 단위까지 확인 |
| range | date 구간 또는 instant 구간 하나 | 시작 포함·끝 미포함 |

날짜만 있는 자료를 BNT 00:00 실제 발생 시각으로 표시하지 않는다. 문서 작성일/보고일/이관일은 발생일과 구분한다. 시각을 갖는 경우에만 DDL이 신고 처리 시각 ≥ 접수 시각을 비교한다. 날짜 범위끼리의 충돌, OCR 오류, 완료일과 원문 Pending의 충돌은 importer가 `quality_issues`로 보존하고 검토한다. 원문을 고쳐 추정 시각을 만들지 않는다.

## 6. 공간·행정구역·수도망

### 6.1 공간 근거

- PostGIS 저장은 EPSG:4326이며 GeoJSON 순서는 `[longitude, latitude]`이다.
- `event_locations.kind`는 실제 검증 좌표, 행정 대표점, 지명 참조, 검토 후보, 예시, 미상으로 구분한다.
- `precision_m`는 근거가 있는 불확실성 거리이며 미상은 null이다. 행정 대표점을 정밀한 사고 지점으로 표시하지 않는다.
- `verified_incident`는 검토자와 근거가 필요하다. 현재 역사 자료에서 이를 0건보다 늘리려면 추가 원천 확인이 필요하다.
- 경계에 걸친 장소, 여러 후보 지명, 행정 표기 충돌은 unmatched/ambiguous 판정과 후보 근거를 보존한다. 첫 번째 포함 폴리곤을 공식 주소로 단정하지 않는다.

### 6.2 행정구역

`boundary_sets`에 공급자, release version, 원문 버전, reference year, authority status를 저장한다. GADM 4.1은 `reference`이고 기준 연도는 확인 전 null이다. 파일 다운로드 연도를 경계 기준 연도로 쓰지 않는다.

District(level1)와 Mukim(level2)은 같은 boundary set 안에서 부모를 참조한다. location의 district/mukim 판정에도 boundary set을 명시한다. 복합 FK와 trigger는 다른 버전 혼합과 잘못된 부모 연결을 거부한다. 4/39는 이번 이관 검증 기준이며 미래 경계 개정을 막는 전역 CHECK로 고정하지 않는다.

### 6.3 시설·급수구역·위상

`assets`는 원천 레이어/FID를 고유 source record에 연결한다. 중복/null인 원천 `AssetID`를 전역 PK로 사용하지 않는다. 원본 속성(raw properties)과 표준 속성을 함께 둔다.

- 배관/연결관: LineString/MultiLineString. 밸브/소화전/저수시설: Point.
- 원문 길이·단위와 계산 길이·계산 방법을 구분한다. 현재 미터 길이 산정은 EPSG:32650 변환을 명시한다.
- 원천 급수구역 3개와 검증된 DMA는 다르다. `dma_verified=true`에는 검증 근거가 필요하다.
- Lambak A/B 공통 레이어를 임의로 나누지 않는다. source label, spatial intersection, verified supply를 구분해 N:M membership으로 저장한다.
- `network_versions`, `network_nodes`, `pipe_topology`, `asset_node_links`로 연결 관계를 별도 관리한다. 같은 network version의 노드만 연결할 수 있다.
- 지도에서 선 끝이 가까워 보이는 것은 검증된 연결이 아니다. 검증 전 연결 차단/유량 추적을 실제 운영 결과로 표시하지 않는다.
- 밸브의 개폐 상태와 수압·유량은 정적 GIS 속성이 아니라 시점이 있는 운영 관측/조치로 다룬다.

현재 원천에는 실제 검증된 네트워크 위상이 없다. 이 스키마는 이를 저장할 자리이며 자동 추정 결과를 verified로 승격하지 않는다.

## 7. 센서·관측·기상 예측

`observation_stations → sensor_installations → sensor_channels`로 위치·설치 기간·계측 항목·단위를 정의한다. 센서는 하천 관측소, 수도 시설, 네트워크 노드와 연결할 수 있다. 실제 연결 증거가 없으면 unverified이다.

- 단위와 parameter는 같은 물리 차원이어야 한다. 수위에는 표고/수심 등 기준면 `datumReference`가 필요하다.
- 원시 값/원시 단위와 표준 값/단위를 구분한다. CP 등 원천 의미가 불명확한 필드는 표준 물리량으로 임의 해석하지 않는다.
- `(channelId, observedAt)`가 관측의 정체성이고 수정은 `observation_revisions`에 추가한다.
- quality는 valid/suspect/missing/rejected이다. 결측·거부 값은 null이며 0으로 보간하지 않는다. 이상값, 지연 도착, 시계 오차, 재전송, 변환 오류는 quality issue와 원문을 남긴다.
- 채널의 예상 수집 주기와 마지막 수집/관측 시각을 구분한다. 최신이라는 이유만으로 정상 상태로 표시하지 않는다.
- 예시 센서의 데이터 모드와 실측 운영 관측을 혼합하지 않는다. API가 station/sensor mode 일치와 설치 유효 기간을 검사한다.

`forecast_runs`는 공급자·모델·발표 시각·수신 시각·원문 버전을 갖는다. `forecast_values`는 유효 구간, 단위, statistic, product(model_current/hourly/daily)를 저장한다. Open-Meteo의 current 모델 값도 이 계열에 두며 실측 observation으로 저장하지 않는다. 특정 과거 재난 상세에 오늘의 Windy/예보를 그 사건 당시 관측처럼 표시하지 않는다.

대규모 운영 수집에서는 관측 월 단위 파티셔닝, 보존 기간, 압축/아카이브를 별도 용량 시험 후 도입한다. 초기 DDL은 일반 테이블이며 TimescaleDB 같은 추가 의존성을 전제하지 않는다.

## 8. 누수 이력·학습 라벨·분석

원천 11건은 `leak_history`이고 현재 경보 목록이 아니다. detected/repaired와 실제 누수 onset/end를 따로 둔다. 완료일이 기록되어도 실제 종료 시각이 확정되었다고 보지 않는다. Pending 원문과 날짜 충돌도 유지한다.

15분 학습 라벨은 별도 `leak_training_labels`에 저장한다.

- `confirmed_leak=1`, `confirmed_normal=0`, `unknown=null`.
- confirmed에는 근거 레코드, 검토자, 검증된 공간 매핑, 실제 운영 관측을 요구한다.
- 이관 누수 이력이 없다는 이유만으로 정상(0) 라벨을 만들지 않는다.
- 일 단위 누수 날짜를 하루의 모든 15분 슬롯에 확정 라벨로 복제하지 않는다.
- 매핑/관측 여부 boolean의 사실성은 데이터 품질 작업과 API 검토 책임이다. DB는 체크 여부와 필수 근거의 존재를 강제한다.

`analysis_models`는 모델 버전·artifact hash·검증 근거를 저장한다. `analysis_results`는 입력 snapshot, 기준 시각, 예측 대상 구간, 값의 종류와 availability를 갖는다. `anomaly_score`를 `leak_probability`로 이름만 바꿀 수 없다. 누수 확률은 probability validation이 있는 모델만 참조하고 0..1로 제한한다. 현재 자료 부족 상태는 `insufficient_data`와 null로 반환한다. 예시 확률·정확도·예측 성공률을 생성하지 않는다.

## 9. 권한·개인정보·미디어

기관/사용자/역할은 `agencies`, `users`, `roles`, `user_role_grants`로 분리한다. 권장 역할은 viewer, operator, dispatcher, reviewer, supervisor, importer, administrator이다. 역할의 기관 범위와 유효 기간을 검사한다. 담당자와 담당 기관의 복합 FK는 불일치를 막는다.

API는 인증 토큰에서 actor를 도출한다. 조회의 기관 범위, event assignment, data mode 권한, source/media classification을 검사한 뒤 DTO를 만든다. 목록·통계·지도·검색에도 동일 범위를 적용한다. 존재를 숨겨야 하는 타 기관 UUID는 404로 응답한다.

연락처·피해자 이름·상세 주소·차량 번호 등 원문 개인정보를 이벤트 공개 JSON에 복사하지 않는다. 원문은 접근이 통제된 object storage에 두고 `redacted_payload`에 검토된 정보만 저장한다. 세부 연락처 업무가 필요하면 별도 암호화된 개인정보 저장소와 접근 사유 로깅을 구현한다. 이 초기 DDL에는 평문 연락처 컬럼을 만들지 않았다.

`media_objects`는 object key, 해시, MIME, 크기, 원문 페이지·crop, 최초 privacy 상태를 저장한다. 검토는 `media_reviews`에 다음 버전으로 추가하고 `current_media`가 현재 열람 등급과 승인 상태를 투영한다. public에는 privacy approved가 필요하다. 원본 PDF와 사진은 source의 배포 허용과 열람 권한을 확인한 후 짧은 만료 시간의 서명 URL로 제공한다. 목록 DTO에는 object key·스토리지 경로·서명 URL을 포함하지 않는다. 업로드에는 MIME 확인·크기 제한·악성 파일 검사·얼굴/주소 노출 검토가 필요하다. 기존 원본 PDF 미포함 배포를 깨지 않는다.

감사 로그에 원본 토큰, 연락처, 전체 원문 payload를 저장하지 않는다. `changes_redacted`는 변경 필드·이유·버전 중심으로 제한한다. 법정 삭제/보존 종료는 승인된 별도 운영 절차로 원문을 제거·익명화하고 감사 메타데이터를 남긴다. append-only trigger를 일반 앱이 해제하는 API는 없다.

## 10. API·동시성·페이지 일관성

구체적인 endpoint와 DTO는 [OpenAPI](api-contract.yaml)를 따른다. 기본 경로는 `/api/v1`이다. 이는 정적 Node 서버에 이미 존재하는 기능이 아니라 구현 대상 계약이다.

### 10.1 쓰기 명령

1. 인증, 기관 권한, 입력 검증을 한다.
2. `Idempotency-Key`를 actor+정규화 route 범위로 확인한다. 같은 키·같은 request hash는 이전 성공 응답을 재전송하고, 같은 키·다른 payload는 409이다.
3. 갱신은 `If-Match: "7"` 같은 대상 entity의 버전을 요구한다. 헤더 누락은 428, 현재 버전과 불일치는 409이다. 여러 entity를 다루는 명령은 본문에 expectedEventVersion 등 추가 전제를 둔다.
4. 부모 이벤트 → 대상 신고/작업/단계 순으로 잠근다. 현재 스냅샷에 변경 입력을 적용한 완전한 다음 버전을 INSERT한다.
5. 명령 결과·감사 로그·outbox를 같은 트랜잭션에 넣고 커밋 후 응답한다. 한 요청에서 외부 알림 발송을 먼저 하지 않는다.
6. outbox worker는 전송 결과를 append한다. 재시도에도 동일 outbox ID를 수신 측 중복 키로 쓴다.

`command_dedup`의 성공 기록은 domain write와 원자적으로 저장한다. 동시에 처음 도착한 같은 키는 transaction advisory lock 등으로 직렬화한다. Idempotency 재전송 판정은 오래된 If-Match 오류보다 먼저 수행한다. 트랜잭션 deadlock/serialization 오류는 제한적으로 재시도하고 실패 시 충돌 응답으로 매핑한다. 클라이언트 입력 actorId는 받지 않는다.

API 문제 응답은 `code`, `message`, `requestId`, 선택적 `fieldErrors`, `currentVersion`, `blockers`를 포함한다. 403 권한, 404 미존재, 409 버전/중복키 충돌, 410 만료 snapshot, 422 관계·상태·종결 조건 오류, 428 전제 누락을 구분한다.

### 10.2 조회·페이지·지도 집계

- 목록 기본 dataMode는 operational이다. example은 명시적으로 요청한다.
- 첫 페이지에서 서버가 actor·권한 범위 hash·정규화 필터·source version·asOf를 고정한 query snapshot을 생성한다.
- cursor는 snapshot ID와 마지막 정렬 키(createdAt/id 등)를 포함한 불투명 서명 문자열이다. offset을 새 조회에 반복 적용하지 않는다.
- 이후 페이지와 지도/통계는 동일 snapshot을 사용한다. snapshot의 asOf 이전 revision 중 마지막 버전을 조회한다. 정정과 새 이벤트 유입 때문에 페이지가 흔들리지 않도록 한다.
- cursor와 다른 필터를 함께 보내면 422이다. 만료는 410이고 처음부터 다시 조회한다. 권한 변경은 scope hash를 다시 확인한다.
- 대규모 snapshot은 DB commit 시각 일관성을 확보해야 한다. 단순 recordedAt 비교만으로 미커밋 동시 트랜잭션을 숨길 수 없으므로, 구현 시 조회 결과 ID/버전의 물리적 snapshot 또는 read replica commit watermark를 사용한다. 초기 DDL의 `query_snapshots`는 메타데이터 자리이며 이 물리화 로직은 별도 구현이다.
- 지도는 bbox·layer·zoom·snapshot·source version으로 조회한다. 단순화된 대표 형상에는 representation과 원본 precision을 표시한다. 상세 형상과 화면용 단순화 형상을 혼동하지 않는다.
- limit 기본 50, 최대 200. 전체 17/82/45/82는 통계 endpoint로 조회하며 현재 페이지 길이를 전체 건수로 표시하지 않는다.

## 11. DB와 서비스의 책임 경계

### DDL이 직접 검사하는 것

- FK 존재, 같은 이벤트/같은 경계 버전/같은 네트워크 버전 연결.
- 시간 정밀도별 필드 조합과 날짜 구간, 단위의 물리 차원, 유한 관측 값.
- event/report/task/SOP/observation 버전의 연속 증가와 append-only UPDATE/DELETE 거부.
- 역사 초기 상태 unknown, 신규 received, 허용 상태 전이, 보고서 완료 결과 필수.
- SOP 승인 버전·전 단계 생성·선행 순서·증거 개수·독립 검토·terminal 단계 불변.
- 필수 작업/SOP 미완료 종결 차단, 현재 버전에 대한 승인 검토, 종결과 작업 추가의 직렬화.
- 검증 없는 확률 모델 연결 방지, confirmed label의 필수 근거, geometry 종류와 주요 유효성.

### API·이관기·운영 배포가 추가로 구현해야 하는 것

- bearer token 검증, 역할/기관 범위, 면제·종결 권한, 비공개 원문 접근, signed URL, audit/outbox의 누락 없는 동시 쓰기.
- Idempotency 요청 해시/동시 키 잠금, If-Match, 허용된 DTO 필드, JSON schema 검증, deadlock 재시도.
- GADM 4/39 및 원천 수량 검증, source page 범위/crop 좌표, source ID 충돌 격리, GIS 의미·위상 검증.
- source_record layer/FID와 asset 메타데이터 일치, 센서 설치 기간 겹침·관측 모드·quality 검토, 물리 단위 변환.
- 검증된 누수 라벨/모델 검증 근거의 실질 타당성, 의미가 겹치는 피해 주장 중복 합산 방지.
- query snapshot 물리화/서명, 보존 기간, 암호화, 백업/복구, 파티셔닝, privacy 정정/삭제 운영 절차.
- 최소 권한 DB 로그인 생성과 명시적 GRANT. 초기 DDL은 PUBLIC 접근을 철회하지만 애플리케이션 RLS 정책과 로그인 역할을 생성하지 않는다. 앱은 DB owner/superuser를 사용하지 않는다.

DDL의 constraint/trigger는 우회 가능한 table owner의 악의적 변경까지 막는 보안 경계가 아니다. 실제 권한과 서비스 트랜잭션 구현을 함께 검증해야 한다.

## 12. 구현 순서와 검증 계획

1. 테스트용 PostgreSQL 16+/PostGIS 3 환경을 별도로 준비하고 이 migration을 빈 DB에 적용한다. 이번 작업은 설계 파일 생성·정적 검증만 수행하며 DB를 생성하거나 DDL을 실행하지 않는다.
2. 기관·최소 사용자·상태 분류·단위·SOP 승인 정의를 별도 seed로 준비한다. 운영 계정/자격증명을 이 저장소에 넣지 않는다.
3. source manifest 기반 이관 dry run을 수행해 원본 해시, baseline 수량, 미상 시간·좌표, 격리 결과를 확인한다.
4. 읽기 API와 DTO adapter를 연결해 기존 화면의 이벤트/신고/조치/피해 통계가 보존되는지 확인한다.
5. append-only 쓰기·권한·ETag·audit/outbox를 구현한다. 그 다음 SOP 검토/종결을 연결한다.
6. 센서/예보/분석은 검증된 원천이 연결될 때 활성화한다. 실측 미연결 상태를 유지한다.

필수 통합 테스트:

| 시나리오 | 기대 결과 |
|---|---|
| 이벤트 A의 신고를 B의 작업/사진/조치에 연결 | FK 거부, 전체 rollback |
| 완료 신고 하나 또는 82개 추가 | 부모 이벤트 자동 종결 없음 |
| 이전 report/event 버전에 UPDATE/DELETE | append-only 오류 |
| 같은 ETag의 동시 수정 | 하나 성공, 하나 409; 이전 이력 보존 |
| 같은 Idempotency-Key 재전송/본문 변경 | 같은 성공 결과 / 409 |
| 역사 이관 완료 상태 또는 가공한 자정 시각 | 이관 검토 실패, 원문 정밀도 유지 |
| SOP 필수 체크/증거 부족, 자기 제출 검토 | 거부 |
| 다른 SOP 버전의 단계 연결, 역방향 의존 | FK/순서 제약 거부 |
| 필수 작업 미완료·필수 SOP 미완료 종결 | blockers와 422 |
| 종결과 신규 필수 작업의 동시 트랜잭션 | 직렬화 후 하나 차단, 미완료 작업을 가진 종결 없음 |
| 완료 작업의 다른 이벤트 task ID 연결 | FK 거부 |
| 관측 단위 차원 오류/NaN/결측값 0 대입 | 제약/입력 검증 거부 |
| 날짜 범위만 있는 누수에서 확정 15분 라벨 생성 | 근거 부족으로 거부 |
| 검증 없는 모델의 leak_probability | FK/check 거부 |
| 교차 기관 목록·media URL 조회 | 누출 없이 403/404 |
| 페이지 사이 신규 생성·정정·권한 변경 | snapshot 결과 일관성 또는 명시적 재조회 요구 |

정적 SQL 파서는 문법만 확인한다. PostGIS 함수 존재, PL/pgSQL 실행, 권한, trigger 순서와 동시성은 위 DB 통합 테스트로 별도 확인해야 한다.

### 이번 산출물의 정적 검증 결과

- SQL 문법 파서: 141개 문장 통과. 72개 테이블, 179개 FK의 참조 컬럼과 대상 PK/UNIQUE를 추가 검사했다.
- 동적 trigger 대상 테이블 이름과 부모 event_id 컬럼을 검사했다.
- OpenAPI 3.1 검증: 44개 경로, 54개 operation, 89개 schema 통과. 시간 정밀도 DTO의 정상/오류 조합과 문서 내부 링크도 확인했다.
- PL/pgSQL 함수는 로컬 파서가 trigger/application catalog 타입을 처리하지 못해 실행 의미 검증을 하지 못했다. PostgreSQL/PostGIS 인스턴스를 실행하거나 DDL을 적용하지 않았다. DB 통합 검증은 위 테스트 계획에 남아 있다.
