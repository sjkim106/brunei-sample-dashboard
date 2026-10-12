# Brunei Disaster & Water Dashboard

브루나이 재난·수도 상황관리 화면입니다. 기존 샘플을 현재 통합 화면 소스로 교체했으며, 재난 이력·신고·GIS·수도 시설·수위·기상·SOP를 한 프로젝트에서 실행합니다.

## 실행

**Next.js 16.3.8 + React 19.3.0 + Tailwind CSS 4.3.3** 기반입니다. Node.js 22.12 이상이 필요합니다.

```sh
git clone https://github.com/sjkim106/brunei-sample-dashboard.git
cd brunei-sample-dashboard
npm ci
npm run dev
```

[재난상황관제](http://127.0.0.1:3210/disaster)에서 시작합니다.

| 명령 | 동작 |
| --- | --- |
| `npm run dev` | 필요한 파일을 생성하고 원천 변경을 감시한 뒤 Next.js 개발 서버 실행 |
| `npm test` | 원천자료 관계, 이벤트·신고 업무 규칙, 표시 설정, 런타임 회귀 검사 |
| `npm run build` | 필요한 파일을 생성한 뒤 `next build`로 프로덕션 빌드 |
| `npm start` | `.next/`의 빌드 결과로 Next.js 프로덕션 서버 실행 |

개발·프로덕션 서버의 기본 주소는 `127.0.0.1:3210`입니다. 다른 포트는 `npm run dev -- --port 3211` 또는 `npm start -- --port 3211`로 지정합니다. 프로덕션 실행 전에는 빌드가 필요합니다.

```sh
npm run build
npm start
```

`tools/prepare.mjs`는 기존 업무 코드를 `src/runtime/generated-engine.js`로 묶고 필요한 정적 자산을 `public/`에 생성합니다. 두 생성 경로는 Git에서 제외되며 개발 시작과 빌드 전에 자동 준비됩니다. 생성 파일을 직접 수정하지 말고 원천 JS·CSS·`assets/`를 수정합니다. 개발 명령은 `tools/dev.mjs`가 생성 작업과 업무 모듈·지도 프레임 원천 감시를 함께 실행합니다. `assets/`를 수정한 뒤에는 `npm run prepare:app`을 실행하거나 개발 서버를 다시 시작합니다.

## Vercel 배포 설정

| 설정 | 값 |
| --- | --- |
| Framework Preset | Next.js |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | 기본값 유지 (`.next`) |

App Router가 `/water`, `/incident?case=…` 같은 화면 경로를 처리합니다. 런타임 설정은 `/runtime-config.json`, `/windy.local.json`의 Next.js Route Handler에서 제공합니다. 프로덕션에는 Next.js 서버/플랫폼 런타임이 필요합니다.

Windy를 사용할 배포 환경에는 선택 환경변수 `WINDY_MAP_API_KEY`를 설정합니다. 키가 없으면 기본 상세 GIS를 사용합니다. 로컬 `windy.local.json`과 원문 PDF는 배포에 포함하지 않으며, 프로덕션 원문 PDF 요청은 404로 응답합니다. 원문 조회를 배포에 추가하려면 별도 접근 제어와 저장소 연동을 구현해야 합니다.

## 주요 화면

| 화면 | 경로 | 내용 |
| --- | --- | --- |
| 재난상황관제 | `/disaster` | 이벤트 이력·활성 현황·지역 GIS·유형과 연도별 통계 |
| 수도관제 | `/water` | 관로·시설 아이콘·누수 이벤트·지역별 시설 집계 |
| 구역 분석 | `/water-analysis` | DMA 비교·누수 이력·관로 제원·위험 분석 |
| 이벤트 관리 | `/events` | 접수·담당·대응·피해·종결 이력 |
| 이벤트 상세 | `/incident?case=<이벤트ID>` | 하위 신고·사진·조치·SOP·근거 |
| 기상 | `/weather` | 브루나이 4개 대표 지역의 Open-Meteo 현재 기상·예보 |
| 수위 | `/river` | 4개 강의 센서 도식·GIS·수위 그래프 |
| 데이터·연동 | `/data` | 수집 자료와 연결 상태 |

재난 발생 **1건을 부모 이벤트 1건**으로 관리합니다. 신고는 `eventId`로 부모에 연결되는 하위 데이터입니다. 이관 이력은 이벤트 17건이며, 강풍 이벤트 1건에 신고 82건이 연결됩니다. 기관 조치 45건과 신고 처리 결과 82건은 각각 집계합니다.

신고 접수·처리 기록이 늘어나도 부모 이벤트 수는 증가하지 않습니다. 신고 처리 완료와 이벤트 SOP·종결 상태도 별도로 관리합니다. 기존 신고 ID 주소는 부모 이벤트와 선택 신고 주소로 전환합니다.

## 지도와 선택 설정

화면 오른쪽 상단에서 **한 / EN**으로 표시 언어를, **다크 / 라이트** 버튼으로 테마를 변경합니다. 선택은 브라우저에 저장되며 다른 화면과 GIS 팝업에도 적용됩니다. 이벤트·신고 원본, 입력 중인 내용과 필터값은 그대로 유지됩니다.

표시 설정은 `brunei-display-preferences-v1`에 별도로 저장합니다. 번역은 `ui-translations.js`, 테마는 `appearance.css`에서 관리합니다.

기본 설치는 OpenStreetMap과 번들 Leaflet로 GIS를 표시합니다. Windy 키를 설정하면 재난 GIS에서 기상 지도와 상세 지도를 전환할 수 있습니다. 상세 지도는 줌 19까지 지원합니다.

```sh
cp windy.example.json windy.local.json
```

`windy.local.json`의 `apiKey`에 사용 중인 Windy 키를 입력하고 새로고침합니다. 이 파일은 Git에서 제외되며 개발 환경에서만 읽습니다. 프로덕션은 `WINDY_MAP_API_KEY` 환경변수를 사용합니다. Windy Map Forecast 키는 브라우저에서 사용하는 키이므로 공급자의 허용 도메인 설정을 적용해야 합니다. 키가 없거나 초기 연결이 실패하면 상세 GIS를 사용합니다.

원문 PDF는 저장소에 포함하지 않습니다. 이벤트·신고·GIS 가공 데이터와 추출 사진은 포함되어 있어 원문 없이 실행됩니다. 개발 환경에서 승인된 원문을 설치하는 방법은 [원문 폴더 안내](assets/ndmc-documents/README.md)를 참고합니다. `/runtime-config.json`이 사용할 수 있는 문서 ID와 Windy 설정 여부를 알려주며, 설치되지 않은 문서는 `원문 미등록`으로 표시합니다. 원문 제공은 개발 환경에 한정됩니다.

OpenStreetMap 타일·Open-Meteo·설정된 Windy 사용에는 인터넷 연결이 필요합니다. 기상은 모델 기반 값이며 BruneiWX 공식 경보·레이더는 아직 연결되지 않았습니다.

## 저장 범위

신규 이벤트, 하위 신고, 처리 기록, 담당 변경과 SOP 진행은 현재 브라우저 `localStorage`의 `brunei-ui-prototype-v2`에 저장합니다. 기존 화면과 저장 키를 유지하므로 같은 접속 주소에서 기존 입력을 이어서 조회할 수 있습니다.

서버 DB·로그인·기관 권한·실제 외부 발송은 아직 구현 대상입니다. 원천에서 확인한 기록과 예시 관측·분석값은 구별해 표시합니다.

## 프로젝트 구성

- `src/app/layout.jsx`, `src/app/(dashboard)/`: App Router 루트 layout과 dashboard 경로 처리
- `src/components/DashboardClient.jsx`: 브라우저 전용 앱의 동적 로딩
- `src/App.jsx`: 화면 전환 사이에 유지하는 클라이언트 앱
- `src/components/`: React 공통 메뉴·표시 설정·화면 어댑터
- `src/features/events/`: React 이벤트 목록·검색·신고 테이블
- `src/data/`: 기존 기록을 보존하는 이벤트·신고 읽기 모델과 처리 상태 변환
- `src/styles.css`: Tailwind 유틸리티와 기존 테마 토큰 연결
- `src/runtime/`: 기존 업무·지도 기능을 React에 연결하는 엔진 원천과 생성 모듈
- 루트의 JS·CSS: 현재 엔진, Next.js layout, Windy 프레임에서 사용하는 업무·지도·테마 원천
- `tools/prepare.mjs`: 업무 모듈·정적 자산 생성
- `tools/dev.mjs`: 준비·원천 감시·Next.js 개발 서버 실행
- `assets/`: GIS·행정경계·재난 이력·사진·Windy 프레임 지도 라이브러리
- `public/`, `.next/`: 자동 생성 자산과 Next.js 빌드 결과
- `database/migrations/001_initial.sql`: PostgreSQL/PostGIS 초기 스키마 설계
- [구현 데이터 설계](docs/data-model.md): 관계, 필드, 업무 규칙, 기존 자료 이관
- [API 계약](docs/api-contract.yaml): 화면과 서버 사이 OpenAPI 명세
- [종합설계서](docs/design.md)
- [화면·데이터 상세 설명](docs/ui-notes.md)

### React 전환 범위

Next.js App Router가 경로와 루트 layout을 관리하며, dashboard 클라이언트 앱은 화면 전환 사이에 유지됩니다. 공통 메뉴, 언어·테마 상태, 이벤트 목록과 신고 테이블은 React 컴포넌트입니다. 기존 도메인 화면 템플릿은 `HtmlView`가 React 요소로 렌더링하고, 루트의 업무 JS는 생성된 ES 모듈 엔진으로 연결합니다. 모든 업무 화면의 상태와 로직을 React로 다시 작성한 단계는 아닙니다.

GIS는 브라우저 전용 동적 로딩(`ssr: false`)으로 실행합니다. Leaflet 지도와 Windy 제어 영역은 SDK가 DOM을 관리하므로 React와 소유 영역을 분리합니다. 화면 전환·HMR 때 지도, 타이머, 이벤트 리스너를 정리합니다. 기존 화면 스타일은 유지하며 새 React 컴포넌트의 배치·반응형 처리는 Tailwind를 함께 사용합니다.

공통 화면 틀은 `AppShell.jsx`, 도메인 화면의 렌더링과 초기화는 `src/runtime/`에서 관리합니다. React가 대체한 이전 화면 틀·렌더링 함수와 자동 부팅 코드는 제거했습니다. 이전 전역변수에 의존하던 `capture_mockups.py`, `verify_operations.py`도 제거했으며, 현재 검증은 `npm test`와 Next.js 실행 화면을 기준으로 합니다. `docs/validation/`과 스크린샷은 당시 검증·설계 기록으로 보존합니다.

데이터 설계서와 SQL/API 명세는 서버 구현을 위한 계약입니다. 현재 화면 저장은 기존 `localStorage`를 유지하며 PostgreSQL 서버 연결과 인증 API는 아직 구현되지 않았습니다.

실행에는 가공된 `assets/`만 필요합니다. Python 데이터 추출 도구는 별도 보관 원천자료·설계자료가 있는 작업 환경용이며 기본 실행·테스트에는 포함하지 않습니다.

이 저장소의 원문 출처와 데이터 정밀도 설명은 가공 데이터에 보존합니다. 원문 PDF, API 키, 빌드 캐시와 개인 환경파일은 커밋하지 않습니다.
