# Smart City Integrated Control Platform

브루나이 정부 스마트 인프라 통합 관제 플랫폼 프로토타입<br>
GIS 중심의 재난 대응·수도 누수 모니터링 운영 대시보드

---

## 목차

1. [개요](#개요)
2. [빠른 시작](#빠른-시작)
3. [시스템 아키텍처](#시스템-아키텍처)
4. [애플리케이션 흐름](#애플리케이션-흐름)
5. [기술 스택](#기술-스택)
6. [프로젝트 구조](#프로젝트-구조)
7. [상태 관리](#상태-관리)
8. [데이터 레이어](#데이터-레이어)
9. [대시보드 도메인](#대시보드-도메인)
10. [GIS 표준](#gis-표준)
11. [다국어 (i18n)](#다국어-i18n)
12. [패널 도움말](#패널-도움말)
13. [압력 이상 판정](#압력-이상-판정)
14. [개발 스크립트](#개발-스크립트)
15. [컴포넌트 아키텍처](#컴포넌트-아키텍처)
16. [설계 원칙](#설계-원칙)
17. [Cursor 프롬프트 가이드](#cursor-프롬프트-가이드)

---

## 개요

본 프로젝트는 **3~5초 안에** 운영자가 다음을 파악할 수 있는 정부급 관제 UI를 목표로 합니다.

1. 무엇이 일어나고 있는가
2. 어디에서 일어나고 있는가
3. 무엇에 영향을 받는가
4. 어떤 조치가 진행 중인가
5. 현재 운영 상태는 무엇인가

### 핵심 도메인

| 도메인        | 시나리오                              | 데이터 출처                           |
| ------------- | ------------------------------------- | ------------------------------------- |
| **재난 대응** | 집중호우·침수·산사태·대피소·도로 통제 | `lib/mock-data.ts` (시나리오 기반)    |
| **수도 누수** | DMA 압력 이상·AI 누수 탐지·수리 출동  | `data/` GIS 샘플 → `lib/sample-data/` |

### 설계 강조점

- **GIS-first**: 지도가 보조 위젯이 아니라 운영의 중심
- **상황 → 영향 → 조치 → 상태** 흐름의 패널 구성
- **컴포넌트 주도 개발(CDD)**: 페이지 전용 UI 최소화
- **한/영 이중 언어** (`lib/i18n.tsx`)
- **선택(포커스) 기반 컨텍스트**: 수도 대시보드는 경보 선택 시 연관 패널·지도 동기화

---

## 빠른 시작

### 요구 사항

- Node.js 18+
- npm

### 설치 및 실행

```bash
npm install
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000) 접속.

### 프로덕션 빌드

```bash
npm run build
npm start
```

### GIS 데이터 동기화 (수도 도메인)

`data/*.geojson`, `data/dma_timeseries_hourly.csv` 수정 후:

```bash
npm run sync:geo
```

배관 자산 재생성 + 동기화:

```bash
npm run rebuild:pipes
```

행정구역(GADM) 갱신:

```bash
npm run fetch:admin
```

---

## 시스템 아키텍처

```mermaid
flowchart TB
  subgraph entry [Entry]
    LP[LandingPage]
  end

  subgraph providers [React Context Providers]
    I18n[I18nProvider]
    GIS[GisProvider]
    Water[WaterOperationalProvider]
  end

  subgraph dashboards [Dashboards]
    DD[DisasterDashboard]
    WD[WaterDashboard]
    DDP[DisasterDetailPages]
    WDP[WaterDetailPages]
  end

  subgraph data [Data Layer]
    MD[lib/mock-data.ts]
    SD[lib/sample-data/]
    RAW[data/]
    WR[lib/water-relations.ts]
    PA[lib/pressure-anomaly/]
  end

  subgraph gis [GIS]
    MP[MapPanel + Leaflet]
    WLC[WaterMapControls]
  end

  LP --> DD
  LP --> WD
  I18n --> GIS
  GIS --> DD
  GIS --> WD
  Water --> WD
  Water --> WDP
  DD --> DDP
  WD --> WDP
  WD --> MP
  DD --> MP
  RAW -->|sync:geo| SD
  SD --> MD
  MD --> WR
  WR --> Water
  SD --> PA
  PA --> Water
```

### 레이아웃 계층 (공통)

모든 대시보드는 동일한 4단 운영 레이아웃을 따릅니다.

1. **상황 요약** — KPI, 긴급 배너, 시나리오 카드
2. **GIS 운영** — Leaflet 2D 지도 + 레이어/클릭 동기화
3. **영향·대응** — 클러스터, 워크플로, 출동·수리팀
4. **타임라인·모니터링** — 이벤트 타임라인, 센서·인프라 상태

---

## 애플리케이션 흐름

라우팅은 Next.js App Router 단일 페이지(`app/page.tsx`)에서 **클라이언트 상태**로 처리합니다.

```
Landing
  ├─ Disaster Dashboard
  │    └─ Detail (gis | incidents | response | shelter | timeline)
  └─ Water Dashboard
       └─ Detail (gis | alerts | pressure | repair | supply | sensors)
```

진입점: `components/dashboard/smart-city-dashboard.tsx`

| 상태 (`AppState`) | 화면                  |
| ----------------- | --------------------- |
| `landing`         | 도메인 선택           |
| `disaster`        | 재난 대응 메인        |
| `water`           | 수도 누수 메인        |
| `disaster-detail` | 재난 패널 확대 페이지 |
| `water-detail`    | 수도 패널 확대 페이지 |

`WaterOperationalProvider`는 수도 메인·상세 페이지에만 마운트됩니다. 재난 도메인은 로컬 `useState`로 사고 선택을 관리합니다.

---

## 기술 스택

| 영역       | 구현                                                                      |
| ---------- | ------------------------------------------------------------------------- |
| 프레임워크 | Next.js 16 (App Router)                                                   |
| UI         | React 19, TypeScript                                                      |
| 스타일     | Tailwind CSS 4, shadcn/ui (Radix)                                         |
| 지도       | Leaflet + react-leaflet                                                   |
| 차트       | Recharts                                                                  |
| 상태       | React Context (`GisProvider`, `WaterOperationalProvider`, `I18nProvider`) |
| 데이터     | 정적 JSON/CSV → TypeScript 모듈 (프로토타입, API 없음)                    |

> README 초안의 Zustand, React Query, MapLibre, i18next는 **미적용**. 현재는 Context + 커스텀 i18n 딕셔너리입니다.

---

## 프로젝트 구조

```
smart-city-dashboard/
├── app/                          # Next.js App Router
│   ├── layout.tsx
│   ├── page.tsx                  # SmartCityDashboard 마운트
│   └── globals.css
├── components/
│   ├── dashboard/                # 운영 UI (대시보드·패널·지도)
│   │   ├── smart-city-dashboard.tsx
│   │   ├── disaster-dashboard.tsx
│   │   ├── water-dashboard.tsx
│   │   ├── map-panel.tsx
│   │   ├── *-detail-pages.tsx
│   │   └── ...
│   └── ui/                       # shadcn/ui 프리미티브
├── lib/
│   ├── mock-data.ts              # 통합 export (재난 + 수도 re-export)
│   ├── sample-data/              # GIS 파싱·시계열·KPI
│   │   ├── index.ts
│   │   ├── geo/*.json            # sync:geo 결과물
│   │   ├── map-layers.ts
│   │   └── timeseries.json
│   ├── water-relations.ts        # 경보 ↔ 배관·센서·팀 연관
│   ├── water-operational-context.tsx
│   ├── gis-context.tsx
│   ├── i18n.tsx
│   ├── panel-help.ts             # 패널별 ? 도움말
│   ├── pressure-anomaly/         # 압력 이상 판정 엔진
│   └── water-banner-content.ts
├── types/
│   └── dashboard.ts              # Incident, LeakageAlert, Sensor 등
├── data/                         # 원본 샘플 (GeoJSON, CSV)
├── scripts/
│   ├── sync-sample-geo.mjs
│   ├── rebuild-pipe-assets.mjs
│   └── fetch-admin-districts.mjs
└── hooks/
```

---

## 상태 관리

### `GisProvider` (`lib/gis-context.tsx`)

전 도메인 공통 GIS 상태.

| 필드              | 설명                                                                  |
| ----------------- | --------------------------------------------------------------------- |
| `selection`       | `{ type, id }` — alert, incident, district, pipeline, sensor, team 등 |
| `hover`           | 호버 하이라이트                                                       |
| `mapView`         | center, zoom                                                          |
| `selectItem`      | 동일 항목 재클릭 시 **선택 해제** (토글)                              |
| `focusOnLocation` | 지도 포커스 이동                                                      |

### `WaterOperationalProvider` (`lib/water-operational-context.tsx`)

수도 도메인 운영 컨텍스트. GIS 선택과 경보 선택을 동기화합니다.

| 필드                                | 설명                                            |
| ----------------------------------- | ----------------------------------------------- |
| `selectedAlertId`                   | 현재 포커스 경보                                |
| `related`                           | 배관, 센서, 형제 경보, 수리팀, 워크플로, 인프라 |
| `overview`                          | 미선택 시 네트워크 전체 집계                    |
| `pressureVerdict`                   | `lib/pressure-anomaly` 판정 결과                |
| `toggleAlert` / `selectFromCluster` | 경보·DMA 클러스터 선택                          |

### 재난 도메인

`DisasterDashboard` 내부 `useState`로 `selectedIncidentId` 관리. GIS Provider와 패널 리스트 연동.

---

## 데이터 레이어

### 파이프라인

```
data/*.geojson, dma_timeseries_hourly.csv
        │  npm run sync:geo
        ▼
lib/sample-data/geo/*.json, timeseries.json
        │  lib/sample-data/index.ts (파싱·좌표·KPI)
        ▼
lib/mock-data.ts (앱 통합 export)
        │
        ├── water-relations.ts (연관 엔티티)
        └── water-operational-context.tsx
```

### `data/` 레이어 (수도)

| 파일                                                          | 역할                                          |
| ------------------------------------------------------------- | --------------------------------------------- |
| `admin_district.geojson`                                      | GADM ADM1 행정구역 (지도 **행정구역** 레이어) |
| `dma_boundary.geojson`                                        | DMA 메타·KPI·클러스터 (choropleth용 폴리곤)   |
| `pipe_network.geojson`                                        | DMA 내 직교 배관 트리                         |
| `leak_event.geojson`                                          | 누수 이벤트 (배관 chainage 스냅)              |
| `pressure_sensor.geojson`                                     | 압력 센서 (누수 pipe_id 연동 알람)            |
| `flow_meter.geojson`                                          | DMA 유입 유량계                               |
| `reservoir.geojson` / `prv_station.geojson` / `valve.geojson` | 인프라·밸브                                   |
| `dma_timeseries_hourly.csv`                                   | 7일 시간별 SCADA 스타일 유량·압력             |

자세한 스키마·좌표계: [`data/README.md`](data/README.md), [`data/raw_data.md`](data/raw_data.md)

> **주의:** 합성/데모 데이터이며 브루나이 정부 공식 운영 데이터가 아닙니다. CRS: EPSG:4326 (WGS84).

### `lib/mock-data.ts` (재난 + facade)

- **재난**: `disasterIncidents`, `responseTeams`, `shelters`, `roadClosures` 등 시나리오 하드코딩
- **수도**: `sample-data`에서 `leakageAlerts`, `sensors`, `pipeLines`, `dmaZones`, `waterTimeline` 등 re-export
- **수리팀**: critical/responding 경보에서 파생 생성

---

## 대시보드 도메인

### 1. 재난 대응 대시보드

**시나리오:** 집중호우 → 침수·산사태 → 긴급 출동·대피소·도로 통제

**레이아웃:** 상단 KPI 4칸 → 본문 3열 (좌 3 / 중앙 지도 6 / 우 3)

| 영역     | 패널                                         | 역할                               |
| -------- | -------------------------------------------- | ---------------------------------- |
| 상단     | Emergency Banner                             | 선택 사고·기상 상황 요약           |
| 상단 KPI | Active Incidents / Alerts / Teams / Evacuees | 운영 지표                          |
| 좌측     | Weather & Risk                               | 기상·위험 시나리오                 |
|          | District Alerts                              | 지역별 경보 클러스터               |
|          | Shelter Status                               | 대피소 점유·용량                   |
|          | Infrastructure                               | 전력·배수 등 시설 상태             |
| 중앙     | Situation Map                                | Leaflet — 사고·팀·대피소·도로 통제 |
| 우측     | Incident List                                | 사고 목록·선택                     |
|          | Response Workflow                            | 대응 단계 추적                     |
|          | Response Teams                               | 출동 팀·ETA                        |
|          | Disaster Timeline                            | 운영 이벤트 타임라인               |

**상세 페이지:** `gis` · `incidents` · `response` · `shelter` · `timeline`

---

### 2. 수도 누수 대시보드

**시나리오:** DMA 압력 이상 → AI 누수 탐지 → 센서 상관 → 수리 출동 → 복구 추적

**레이아웃:** 상단 KPI 4칸 → 본문 3열 (좌 3 / 중앙 지도 6 / 우 3)

**선택 동작**

- 초기: **선택 없음** → 네트워크 전체 집계
- 경보·클러스터·지도·DMA 클릭: **포커스** → 연관 데이터만 표시
- **동일 항목 재클릭**: 선택 해제

| 영역 | 패널 (EN)                                     | 역할                                          |
| ---- | --------------------------------------------- | --------------------------------------------- |
| 상단 | Emergency Banner                              | 미선택: 망 모니터링 / 선택: 압력·원인 강조    |
| KPI  | Alerts / NRW·Sensors / Loss / Connections·DMA | 포커스 여부에 따라 스코프 변경                |
| 좌측 | Pressure Analysis                             | 48h DMA 압력·유량 차트 + 이상 판정            |
|      | District Alerts                               | DMA 클러스터 (NRW%, 건수)                     |
|      | Infrastructure Status                         | 저수지·PRV·유량계                             |
| 중앙 | Pipeline Map                                  | DMA choropleth, 누수·센서·배관·팀·밸브 레이어 |
| 우측 | Leakage Alert List                            | 경보 대기열                                   |
|      | Related Alerts                                | 동일 배관 형제 경보                           |
|      | Response Workflow                             | 감지→분석→수리 단계                           |
|      | Repair Teams / Sensors / Timeline             | 출동·센서·이벤트                              |

**지도 레이어** (`lib/sample-data/map-layers.ts`): 행정구역, DMA, 배관, 누수, 센서, 유량계, 저수지, PRV, 밸브, 수리팀. Choropleth: `nrw` | `risk`.

**상세 페이지:** `gis` · `alerts` · `pressure` · `repair` · `supply` · `sensors`

---

## GIS 표준

- **2D OSM 스타일** Leaflet 타일 (디지털 트윈·3D 미사용)
- 모든 주요 운영 객체는 `GisProvider`와 동기화 (hover, click, focus)
- 수도: GeoJSON 좌표 `[lng, lat]` → 앱 내부 `[lat, lng]` 변환 (`lib/sample-data/index.ts`)
- 누수·센서는 `pipe_id` + `chainage_t`로 배관 위에 스냅

---

## 다국어 (i18n)

- **지원:** 한국어 (`ko`), 영어 (`en`)
- **구현:** `lib/i18n.tsx` — 중첩 딕셔너리 + `pickLocalized()` + `LanguageSwitcher`
- 패널 도움말·배너 문구는 `panel-help.ts`, `water-banner-content.ts`에서 별도 관리

---

## 패널 도움말

각 주요 패널 우측 **?** 버튼 → `lib/panel-help.ts`의 `PANEL_HELP` 항목 표시.

| 도메인 | ID 예시                                                                   |
| ------ | ------------------------------------------------------------------------- |
| 수도   | `water-kpi-alerts`, `water-pipeline-map`, `water-pressure-analysis`, …    |
| 재난   | `disaster-situation-map`, `disaster-incident-list`, `disaster-shelter`, … |

새 패널 추가 시 `PanelHelpId` union + `PANEL_HELP` 엔트리 + `PanelHelpButton` 연결.

---

## 압력 이상 판정

`lib/pressure-anomaly/` — 경보·센서·DMA 임계값 기반 운영 판정.

```
config.ts      → DMA별 임계값 (DMA_ANOMALY_THRESHOLDS)
evaluate.ts    → evaluatePressureVerdict(), 네트워크/경보별 평가
types.ts       → PressureVerdict, PressureEvidence
```

`WaterOperationalProvider`가 `pressureVerdict`를 패널·배너에 전달. `PressureAnalysisPanel`, `ScenarioStatusCard`에서 표시.

---

## 개발 스크립트

| 스크립트       | 명령                    | 설명                         |
| -------------- | ----------------------- | ---------------------------- |
| 개발 서버      | `npm run dev`           | Next.js dev (port 3000)      |
| 빌드           | `npm run build`         | 프로덕션 빌드                |
| 린트           | `npm run lint`          | ESLint                       |
| Geo 동기화     | `npm run sync:geo`      | `data/` → `lib/sample-data/` |
| 배관 재생성    | `npm run rebuild:pipes` | pipe GeoJSON 재빌드 + sync   |
| 행정구역 fetch | `npm run fetch:admin`   | GADM fetch + sync            |

---

## 컴포넌트 아키텍처

### 레이아웃·셸

- `AppShell`, `DashboardHeader`, `LandingPage`, `DomainEntryCard`

### GIS·지도

- `MapPanel` — Leaflet 래퍼 (재난/수도 공용)
- `WaterMapControls`, `DmaChoroplethLegend`
- `GisOperationalWorkspace` (확대 GIS 페이지)

### 운영 패널

- `KpiCard`, `EmergencyStatusBanner`, `SectionCard`
- `AlertClusterPanel`, `InfrastructureStatusPanel`
- `IncidentTimeline`, `ResponseWorkflowTracker`
- `PressureAnalysisPanel`, `ScenarioStatusCard`
- `StatusBadge`, `SeverityIndicator`, `PanelHelpButton`

### 상세·내비게이션

- `DisasterDetailPages`, `WaterDetailPages`
- `PanelExpandButton`, `detail-page-components`

### 그룹 컴포넌트 (레이아웃 조합)

- `SituationSummaryGroup`, `GisOperationalWorkspace`, `ImpactResponseGroup`, `MonitoringTimelineGroup`

---

## 설계 원칙

### GIS-Centric

지도는 운영의 중심. 패널 선택 ↔ 마커/폴리곤 하이라이트 ↔ KPI 스코프가 일관되게 연결됩니다.

### Situation → Impact → Action → Status

위젯 나열이 아니라 **운영 서사** 단위로 패널을 묶습니다.

### Operational Readability

- 정부·유틸리티 관제실 톤 (차분, 정보 위계 명확)
- 사이버펑크·과도한 애니메이션·장식 차트 지양
- Primary / Secondary / Passive 3단 시각 위계

### Component-Driven Development

페이지 전용 로직·UI 최소화. `types/dashboard.ts` 공통 타입, `mock-data` / `sample-data` 단일 출처.

### 데이터 시각화

선호: 운영 요약, 테이블, 타임라인, GIS 오버레이, 워크플로<br>
지양: 의미 없는 파이 차트, 중복 KPI

---

## Cursor 프롬프트 가이드

UI 생성 시 **비주얼만**이 아니라 다음을 명시하세요.

1. 운영 목적 (Purpose)
2. 사용자·상황 (Context)
3. 정보 위계 (Hierarchy)
4. 컴포넌트 구조
5. GIS 상호작용 (선택·호버·필터)
6. UX 제약 (정부급·차분)
7. 기술 제약 (재사용 컴포넌트, Context 연동)

**좋은 예**

> GIS와 연동되는 누수 대응 워크플로 패널. 경보 선택 시 지도 마커·인접 센서 패널이 함께 갱신된다.

**나쁜 예**

> 멋진 미래형 대시보드 카드를 만들어줘.

### 개발 우선순위

1. 정보 위계
2. 운영 명확성
3. GIS 동기화
4. 재사용 컴포넌트
5. 반응형 레이아웃
6. 시각 폴리시

### 최종 제품 목표

실제 국가 인프라 관제·스마트시티 상황실·GIS-first 운영 플랫폼처럼 느껴져야 합니다.<br>
디자인 쇼케이스·마케팅 랜딩이 아닙니다.

---

## BI / CI

- 톤: 브루나이 정부 인프라·국가 스마트시티·유틸리티 관제
- 색: deep navy, dark emerald, muted gold, restrained emergency red

---

## 라이선스·데이터 고지

`data/` 샘플은 프로토타입용 합성 데이터입니다. 운영 배포 시 실제 SCADA/GIS/API 연동으로 교체해야 합니다.
