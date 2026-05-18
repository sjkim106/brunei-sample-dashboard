export type PanelHelpId =
  | "water-kpi-alerts"
  | "water-kpi-nrw-sensors"
  | "water-kpi-loss"
  | "water-kpi-risk"
  | "water-pressure-analysis"
  | "water-district-alerts"
  | "water-infrastructure"
  | "water-pipeline-map"
  | "water-leakage-list"
  | "water-related-alerts"
  | "water-workflow"
  | "water-repair-teams"
  | "water-sensors"
  | "water-timeline"
  | "disaster-weather"
  | "disaster-district-alerts"
  | "disaster-shelter"
  | "disaster-infrastructure"
  | "disaster-situation-map"
  | "disaster-incident-list"
  | "disaster-workflow"
  | "disaster-response-teams"
  | "disaster-timeline";

export type PanelHelpEntry = {
  titleKo: string;
  titleEn: string;
  descriptionKo: string;
  descriptionEn: string;
};

export const PANEL_HELP: Record<PanelHelpId, PanelHelpEntry> = {
  "water-kpi-alerts": {
    titleKo: "경보 KPI",
    titleEn: "Alerts KPI",
    descriptionKo:
      "선택 시 해당 누수 경보 ID와 위험도를, 미선택 시 전체 활성 경보 수와 위험 등급 건수를 표시합니다.",
    descriptionEn:
      "When an alert is selected, shows its ID and risk level; otherwise total active alerts and critical count.",
  },
  "water-kpi-nrw-sensors": {
    titleKo: "NRW / 센서 KPI",
    titleEn: "NRW / Sensors KPI",
    descriptionKo:
      "미선택 시 네트워크 평균·최대 NRW%를, 경보 선택 시 연관 DMA의 이상 센서 수(압력·유량 이상)를 표시합니다.",
    descriptionEn:
      "Network avg/max NRW% when unselected; count of related anomaly sensors when an alert is selected.",
  },
  "water-kpi-loss": {
    titleKo: "추정 손실량 KPI",
    titleEn: "Est. Water Loss KPI",
    descriptionKo:
      "선택 경보의 추정 누수량(m³/h) 또는 망 전체 일일 손실을 시간당 환산한 값입니다.",
    descriptionEn:
      "Estimated loss (m³/h) for the selected alert, or network-wide hourly loss from daily totals.",
  },
  "water-kpi-risk": {
    titleKo: "연결 / DMA KPI",
    titleEn: "Connections / DMA KPI",
    descriptionKo:
      "선택 시 영향 추정 연결수, 미선택 시 고위험 DMA 구역 수와 전체 연결 규모를 표시합니다.",
    descriptionEn:
      "Estimated affected connections for the selected alert, or high-risk DMA count and total connections.",
  },
  "water-pressure-analysis": {
    titleKo: "AI 분석",
    titleEn: "AI Analysis",
    descriptionKo:
      "압력·유량 데이터로 누수 이상을 판정(정상/의심/이상/확인)합니다. baseline 대비 하락, DMA 임계값, 모델 점수 근거 칩, 신뢰도, 48시간 차트 이상 구간을 함께 확인합니다.",
    descriptionEn:
      "Leak anomaly verdict (normal/suspect/anomaly/confirmed) from pressure and flow data, with baseline drop, DMA thresholds, model score, evidence chips, confidence, and 48h chart highlight.",
  },
  "water-district-alerts": {
    titleKo: "지역별 경보",
    titleEn: "District Alerts",
    descriptionKo:
      "DMA(구역)별 누수 경보를 묶어 NRW%, 경보 건수, 대표 원인을 표시합니다. 항목을 클릭하면 지도가 해당 구역으로 이동하고 관련 경보가 선택됩니다.",
    descriptionEn:
      "Groups leak alerts by DMA zone with NRW%, alert count, and top cause. Click a row to pan the map and focus the related alert.",
  },
  "water-infrastructure": {
    titleKo: "인프라 현황",
    titleEn: "Infrastructure Status",
    descriptionKo:
      "정수장, 저수지, 가압장, 유량계 등 주요 수도 시설의 운영 상태를 표시합니다. 선택된 경보와 연관된 시설만 보이거나, 미선택 시 네트워크 전체 시설을 보여줍니다.",
    descriptionEn:
      "Operational status of treatment plants, reservoirs, PRV stations, flow meters, and related assets. Shows facilities linked to the selected alert, or all network assets when nothing is selected.",
  },
  "water-pipeline-map": {
    titleKo: "배관망 지도",
    titleEn: "Map",
    descriptionKo:
      "GIS 지도에서 GADM 행정구역(주/Daerah) 경계, DMA 배관망, 누수·센서·유량계·저수조·수리팀 레이어를 확인합니다. 행정구역 클릭 시 해당 광역의 경보로 포커스됩니다.",
    descriptionEn:
      "GIS map with GADM administrative district boundaries, DMA pipes, leaks, sensors, flow meters, reservoirs, and repair teams. Click a district to focus alerts in that admin area.",
  },
  "water-leakage-list": {
    titleKo: "누수 사건 목록",
    titleEn: "Leakage Alert List",
    descriptionKo:
      "전체 누수 경보 목록입니다. 항목을 클릭해 선택·해제하면 KPI, 지도, 연관 패널이 해당 사건 기준으로 갱신됩니다. 같은 항목을 다시 클릭하면 선택이 해제됩니다.",
    descriptionEn:
      "Full list of leakage alerts. Click to select or deselect an alert; KPIs, map, and related panels update to that incident. Click again to clear selection.",
  },
  "water-related-alerts": {
    titleKo: "동일 배관 연관 경보",
    titleEn: "Related Alerts (Same Pipeline)",
    descriptionKo:
      "현재 선택한 경보와 같은 배관에 연결된 다른 누수 경보를 표시합니다. 복수 누수가 한 배관에서 감지된 경우에만 나타납니다.",
    descriptionEn:
      "Other leak alerts on the same pipeline as the selected incident. Shown only when multiple alerts share one pipe segment.",
  },
  "water-workflow": {
    titleKo: "대응 절차",
    titleEn: "Response Workflow",
    descriptionKo:
      "누수 대응 단계(감지, 분석, 수리 배정 등)의 진행 상황을 표시합니다. 경보를 선택했을 때만 해당 사건의 워크플로우가 표시됩니다.",
    descriptionEn:
      "Progress through leak response stages (detection, analysis, repair dispatch, etc.). Visible only when a specific alert is selected.",
  },
  "water-repair-teams": {
    titleKo: "수리팀 현황",
    titleEn: "Repair Teams",
    descriptionKo:
      "출동 중인 긴급 수리팀의 배정 경보, ETA, 상태를 표시합니다. 경보 선택 시 해당 사건에 배정된 팀만, 미선택 시 활성 수리팀 전체를 보여줍니다.",
    descriptionEn:
      "Emergency repair teams with assigned alert, ETA, and status. Shows teams for the selected alert, or all active teams when no alert is selected.",
  },
  "water-sensors": {
    titleKo: "센서 현황",
    titleEn: "Sensors",
    descriptionKo:
      "압력·유량 센서의 실시간(샘플) 측정값, 이상 점수, 상태를 표시합니다. 경보 선택 시 같은 DMA/배관에 연결된 센서만 필터링됩니다.",
    descriptionEn:
      "Pressure and flow sensors with readings, anomaly score, and status. When an alert is selected, filters to sensors in the same DMA/pipe context.",
  },
  "water-timeline": {
    titleKo: "상황 타임라인",
    titleEn: "Situation Timeline",
    descriptionKo:
      "최근 운영 이벤트(경보 발생, 수리 출동, 밸브 조치 등)를 시간순으로 표시합니다. 선택된 경보와 연관된 이벤트 또는 네트워크 전체 이벤트를 보여줍니다.",
    descriptionEn:
      "Recent operational events (alerts, dispatch, valve actions) in chronological order. Shows events for the selected alert or network-wide activity.",
  },
  "disaster-weather": {
    titleKo: "기상 경보",
    titleEn: "Weather Alert",
    descriptionKo:
      "호우 등 기상 특보와 강수량·풍속 등 핵심 기상 지표를 표시합니다. 재난 대응 우선순위 판단의 참고 정보입니다.",
    descriptionEn:
      "Weather warnings (e.g. heavy rain) with rainfall and wind indicators. Reference for disaster response prioritization.",
  },
  "disaster-district-alerts": {
    titleKo: "지역별 경보",
    titleEn: "District Alerts",
    descriptionKo:
      "행정 구역별 사건·경보 집계입니다. 클릭 시 지도에서 해당 구역으로 이동합니다.",
    descriptionEn:
      "Incident and alert counts by district. Click to focus the map on that area.",
  },
  "disaster-shelter": {
    titleKo: "대피소 현황",
    titleEn: "Shelter Status",
    descriptionKo:
      "대피소별 수용 인원, 정원, 만원 여부를 표시합니다. 이재민 수용 계획 수립에 사용합니다.",
    descriptionEn:
      "Shelter occupancy, capacity, and full status. Used for evacuation planning.",
  },
  "disaster-infrastructure": {
    titleKo: "인프라 현황",
    titleEn: "Infrastructure Status",
    descriptionKo:
      "전력, 통신, 교통, 상수 등 핵심 인프라의 피해·운영 상태를 표시합니다.",
    descriptionEn:
      "Impact status of power, communications, transport, water, and other critical infrastructure.",
  },
  "disaster-situation-map": {
    titleKo: "상황 지도",
    titleEn: "Situation Map",
    descriptionKo:
      "사건, 대응팀, 대피소, 도로 통제 구간을 GIS 지도에서 확인합니다. 객체 클릭으로 상세 정보를 볼 수 있습니다.",
    descriptionEn:
      "GIS map of incidents, response teams, shelters, and road closures. Click features for details.",
  },
  "disaster-incident-list": {
    titleKo: "사건 목록",
    titleEn: "Incident List",
    descriptionKo:
      "활성 재난 사건 목록입니다. 사건을 선택하면 대응 절차·팀·타임라인 패널이 해당 사건 기준으로 갱신됩니다.",
    descriptionEn:
      "Active disaster incidents. Selecting an incident updates workflow, teams, and timeline panels.",
  },
  "disaster-workflow": {
    titleKo: "대응 절차",
    titleEn: "Response Workflow",
    descriptionKo: "선택한 사건의 비상 대응 단계별 진행 상황을 표시합니다.",
    descriptionEn:
      "Emergency response workflow steps and progress for the selected incident.",
  },
  "disaster-response-teams": {
    titleKo: "대응팀 현황",
    titleEn: "Response Teams",
    descriptionKo: "선택 사건에 배정된 대응팀의 위치(ETA), 상태를 표시합니다.",
    descriptionEn:
      "Response teams assigned to the selected incident with ETA and status.",
  },
  "disaster-timeline": {
    titleKo: "상황 타임라인",
    titleEn: "Situation Timeline",
    descriptionKo: "선택 사건과 관련된 최근 상황 변화를 시간순으로 표시합니다.",
    descriptionEn:
      "Chronological timeline of updates related to the selected incident.",
  },
};
