# Smart City Integrated Control Platform

Brunei Government Smart Infrastructure Monitoring Platform

---

# Overview

This project is a GIS-centric smart city operational dashboard platform focused on:

1. Disaster Response Monitoring
2. Water Infrastructure & Leakage Detection

The platform is designed as a government-grade operational command dashboard for real-time situational awareness, infrastructure monitoring, and emergency response coordination.

The system emphasizes:

- operational clarity
- GIS-driven workflows
- modular dashboard architecture
- component-driven development
- multilingual support
- scalable enterprise UI patterns

---

# Core Objectives

The dashboard must allow operators to understand:

1. What is happening
2. Where it is happening
3. What is affected
4. What actions are underway
5. Current operational status

within 3~5 seconds.

---

# Design Principles

## 1. GIS-Centric Architecture

The GIS map is NOT a supporting widget.

The GIS layer is:

- the operational core
- the contextual anchor
- the primary navigation layer

All operational data should connect back to GIS context.

Examples:

- selecting incidents highlights GIS regions
- selecting repair teams highlights routes
- selecting districts filters operational panels
- panel interactions synchronize with map state

---

## 2. Situation-Based Operational Flow

Dashboard layouts must follow:

Situation → Impact → Action → Status

Avoid disconnected widget layouts.

Each dashboard should communicate a coherent operational narrative.

---

## 3. Component-Driven Development (CDD)

All UI must be built as reusable modular components.

Never create tightly coupled page-specific UI.

Prioritize:

- reusable logic
- reusable layouts
- reusable data patterns
- scalable dashboard composition

---

## 4. Operational Readability

The UI is NOT a marketing dashboard.

The UI should feel:

- government-grade
- operational
- GIS-oriented
- infrastructure-focused
- realistic
- calm under pressure

Avoid:

- cyberpunk aesthetics
- over-animation
- dashboard clutter
- equal-weight visual noise
- decorative charts

---

# Platform Structure

## Entry Flow

### Landing Page

User selects:

- Disaster Response Dashboard
- Water Leakage Dashboard

---

# Dashboard Architecture

All dashboards share the same layout structure.

## Unified Layout Hierarchy

### 1. Situation Summary Layer

- KPI row
- operational summary banner
- critical status overview

### 2. GIS Operational Layer

- large OSM-based 2D map
- contextual operational panel
- GIS-linked interactions

### 3. Impact & Response Layer

- impact summaries
- response workflows
- operational coordination

### 4. Timeline & Monitoring Layer

- operational timeline
- sensor monitoring
- infrastructure health

---

# Dashboard Domains

## 1. Disaster Response Dashboard

### Operational Scenario

- rainfall warnings
- flood risk escalation
- emergency response deployment
- shelter operations
- road closure coordination
- infrastructure impact monitoring

### Key Modules

- Incident Monitoring
- Emergency Dispatch
- Shelter Operations
- Road Closures
- Disaster Timeline
- GIS Risk Zones

---

## 2. Water Leakage Dashboard

### Operational Scenario

- pressure anomalies
- AI leakage detection
- sensor correlation
- repair dispatch
- rerouting operations
- restoration tracking

### Key Modules

- Leakage Monitoring
- Pressure Analysis
- Repair Workflow
- Sensor Network
- Water Supply Impact
- GIS Infrastructure Overlay

### Panel Guide (누수 탐지 대시보드 — 패널별 설명)

**목적:** 브루나이 수도망의 누수·압력 이상을 DMA(구역) 단위로 모니터링하고, 경보 선택 시 연관 배관·센서·수리팀을 한 화면에서 추적합니다.

**레이아웃:** 상단 KPI 4칸 → 본문 3열(좌 3 / 중앙 지도 6 / 우 3). 패널 우측 확대 버튼으로 상세 페이지로 이동합니다.

**선택 동작:** 초기 진입 시 **선택 없음** → 전체 네트워크 집계 KPI·리스트·차트. 경보·클러스터·지도·DMA 클릭 시 **포커스** → 해당 누수·DMA 연관 데이터만 표시. **같은 항목 재클릭** 시 선택 해제.

| 영역 | 패널명 (EN) | 역할 |
|------|-------------|------|
| **상단** | Emergency Banner | 선택 전: 수도망 모니터링 요약. 선택 후: 해당 지역 압력 저하·추정 원인 강조. |
| **상단 KPI** | Selected Alert / All Alerts | 경보 ID 또는 전체 경보 수·위험도. |
| | Related Sensors / Avg NRW | 연관 센서 이상 수 또는 네트워크 평균·최대 NRW%. |
| | Est. Water Loss | 선택 경보 추정 손실(m³/h) 또는 망 전체 손실. |
| | Affected Connections / High-Risk DMAs | 영향 연결수 또는 고위험 DMA 개수. |
| **좌측** | Pressure Analysis | 정상/현재 압력·저하율, **48시간 DMA 압력·유량 차트**. 경보 선택 시 해당 DMA 시계열. |
| | District Alerts | DMA별 경보 클러스터(NRW%, 건수). 클릭 시 지도·경보 포커스. |
| | Infrastructure Status | 정수장·저수지·가압장·유량계 등 시설 상태(운영/저하/위험). |
| **중앙** | Pipeline Map | Leaflet GIS: DMA choropleth(NRW% 또는 위험도), 누수·센서·배관·수리팀·밸브·유량계 등 **레이어 토글**. 좌상단 맵 컨트롤로 레이어·색상 모드 전환. |
| **우측** | Leakage Alert List | 전체 누수 경보 목록. 클릭으로 선택/해제, 연관 항목 하이라이트. |
| | Related Alerts (Same Pipeline) | 선택 경보와 동일 배관의 다른 경보(있을 때만 표시). |
| | Response Workflow | 선택 시: 감지→분석→수리 등 단계별 진행. 미선택 시 안내 문구. |
| | All Repair Teams | 출동 중인 수리팀(팀명·경보 ID·ETA·상태). 선택 시 해당 경보 배정팀만. |
| | All Sensors | 센서 ID·압력·유량·이상점수·상태. 선택 시 연관 센서만. |
| | Network Timeline | 최근 운영 이벤트(경보·출동·복구 등) 타임라인. |

**데이터 출처 (프로토타입):** `data/` 샘플 → `lib/sample-data/` (GeoJSON, `dma_timeseries_hourly.csv` 시계열, 누수·센서·배관). `npm run sync:geo`로 GeoJSON을 번들용 JSON으로 동기화.

**상세 페이지 (확대):**

| 페이지 | 설명 |
|--------|------|
| GIS Map | 전체 화면 지도 + DMA/클러스터 사이드바 + 전체 경보 테이블 |
| Leakage Alerts | 경보 대기열·AI 분석·연관 센서·조치 체크리스트 |
| Pressure Analysis | DMA 48h 차트·센서 매트릭스·임계치 위반 분석 |
| Repair Workflow | 수리 작업 보드·진행률·자재·통신 로그 |
| Supply Impact | NRW·손실·인프라 영향 KPI |
| Sensors | 센서 목록·상세·AI 해석 |

---

# GIS Standards

## Mapping Requirements

Use:

- OpenStreetMap style
- 2D GIS only
- realistic operational map visuals

Avoid:

- digital twin
- 3D visualization
- excessive overlays
- noisy heatmaps

---

# Interaction Standards

## GIS Synchronization

All major operational objects should synchronize with GIS.

Supported interactions:

- hover highlight
- click focus
- district filtering
- contextual updates
- route highlighting
- marker synchronization

---

# Localization

## Language Support

Required:

- Korean
- English

Architecture:

- i18n dictionary structure
- reusable translation keys
- language toggle component

---

# BI / CI Direction

## Branding Tone

Inspired by:

- Brunei government infrastructure systems
- national smart city platforms
- utility operations centers

### Preferred Colors

- deep navy
- dark emerald
- muted gold
- restrained emergency red

---

# Component Architecture

## Core Components

### Layout

- AppShell
- DashboardLayout
- DashboardHeader
- SidebarNavigation
- BreadcrumbNav

### GIS

- GISWorkspace
- GISMapPanel
- GISLayerControl
- GISMarkerOverlay
- GISContextPanel

### Dashboard

- KpiCard
- SummaryBanner
- SectionCard
- StatusBadge
- SeverityIndicator

### Monitoring

- IncidentTimeline
- MonitoringTable
- AlertPanel
- InfrastructurePanel

### Workflow

- ResponseWorkflow
- RepairWorkflow
- DispatchTracker
- RestorationTracker

### Shared

- LanguageSwitcher
- ExpandButton
- DetailPageLayout
- ActionToolbar

---

# Panel Extension System

All major panels support:

- expand/detail navigation
- dedicated operational detail pages
- contextual GIS focus
- breadcrumb navigation

Each detail page should:

- preserve operational context
- support GIS synchronization
- maintain layout consistency

---

# Data Structure Principles

Use reusable mock data structures.

Examples:

- incidents
- districts
- response teams
- sensors
- leakage alerts
- repair work orders
- shelters
- road closures

Avoid page-specific hardcoded data.

---

# UI/UX Rules

## Hierarchy Rules

Only use:

1. Primary operational focus
2. Secondary operational detail
3. Passive monitoring

---

## Panel Rules

Do:

- large meaningful operational sections
- grouped related information
- strong spacing
- strong panel boundaries

Avoid:

- small disconnected widgets
- equal-sized cards
- excessive metrics
- duplicated data

---

# Technical Direction

## Recommended Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Zustand or Context API
- React Query
- MapLibre or Leaflet
- i18next

---

# Cursor Workflow Guidelines

## IMPORTANT

Cursor prompts should:

- define operational intent
- define interaction flow
- define component relationships
- define GIS context
- define layout hierarchy

Avoid prompts that only describe visuals.

---

# Example Good Prompt

"Create a GIS-linked leakage response workflow panel that synchronizes with selected map markers and updates nearby operational context panels."

---

# Example Bad Prompt

"Make a cool futuristic dashboard card."

---

# Development Priorities

Priority order:

1. Information hierarchy
2. Operational clarity
3. GIS synchronization
4. Reusable components
5. Responsive layout
6. Visual polish

NOT the reverse.

---

# Final Product Goal

The platform should feel like:

- a real national infrastructure monitoring system
- a smart city operational command center
- a government utility coordination platform
- a GIS-first operational dashboard

NOT:

- a design showcase
- a futuristic concept art UI
- a marketing landing page

# Cursor Prompt Engineering Reference Guide

---

# Core Philosophy

When generating UI with Cursor:

DO NOT describe only visuals.

Always describe:

- operational purpose
- user workflow
- information hierarchy
- interaction logic
- GIS relationships
- component responsibilities

---

# Prompt Structure Standard

Always structure prompts like this:

1. Purpose
2. User Context
3. Information Hierarchy
4. Component Structure
5. GIS Interaction
6. UX Rules
7. Visual Constraints
8. Technical Constraints

---

# Preferred Prompt Pattern

## GOOD

Create a contextual operational response panel for leakage incidents.

Purpose:
Allow operators to quickly assess leakage severity, affected districts, and repair progress.

Information hierarchy:

- critical leakage summary
- affected district
- assigned repair team
- ETA
- restoration status

Interactions:

- selecting incident highlights GIS marker
- selecting district filters nearby panels

Components:

- SectionCard
- StatusBadge
- WorkflowTracker
- GISLinkedMiniMap

Constraints:

- compact but readable
- operational focus
- avoid decorative UI

---

# Avoid Generic Design Prompts

## BAD

Create a modern dashboard card with animations.

Reason:

- no operational meaning
- no hierarchy
- no interaction logic
- no GIS context

---

# Dashboard Composition Rules

Always think in operational groups.

NOT:
random widgets

BUT:
Situation Group
→ GIS Group
→ Response Group
→ Monitoring Group

---

# GIS Rules

GIS is the platform core.

Every operational object should:

- connect to GIS
- synchronize with GIS
- inherit GIS context

---

# Component Design Rules

Every component must define:

- purpose
- input data
- output interaction
- connected state
- GIS relation

---

# State Design Rules

Prefer centralized operational state.

Examples:

- selectedDistrict
- selectedIncident
- selectedSensor
- selectedTeam
- selectedMapLayer

Avoid isolated local-only state when context is shared.

---

# UI Complexity Rules

Complexity should come from:

- operational depth
- contextual relationships
- workflow realism

NOT from:

- excessive visual effects
- too many charts
- too many colors
- excessive cards

---

# Layout Rules

Always establish:

1. Primary focus
2. Supporting operational context
3. Passive monitoring

The user should instantly know:

- where to look first
- what is critical
- what requires action

---

# Data Visualization Rules

Prefer:

- operational summaries
- contextual tables
- timelines
- GIS overlays
- workflow indicators

Avoid:

- decorative pie charts
- meaningless graph spam
- duplicated metrics

---

# Expansion Page Rules

Detail pages are:

- operational workspaces
  NOT
- enlarged versions of widgets

Each detail page should:

- support workflow execution
- deepen operational context
- maintain GIS synchronization

---

# BI/CI Consistency Rules

Maintain:

- government-tech tone
- infrastructure-grade seriousness
- restrained visuals
- operational calmness

Avoid:

- neon overload
- cyberpunk aesthetics
- startup marketing visuals

---

# Technical Prompting Rules

Always mention:

- reusable components
- state relationships
- interaction flow
- data structure expectations

Prefer:

- modular architecture
- scalable patterns
- reusable layouts

---

# Final Mental Model

This product is:

A GIS-first operational command platform.

NOT a dashboard gallery.
