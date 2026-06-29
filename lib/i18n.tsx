"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
} from "react";

export type Language = "ko" | "en";

type TranslationDict = {
  [key: string]: string | TranslationDict;
};

const translations: Record<Language, TranslationDict> = {
  ko: {
    common: {
      dashboard: "통합 관제 플랫폼",
      status: "상태",
      normal: "정상",
      warning: "주의",
      critical: "위험",
      emergency: "긴급",
      active: "활성",
      inactive: "비활성",
      pending: "대기중",
      dispatched: "출동중",
      onScene: "현장도착",
      resolved: "완료",
      lastUpdated: "최종 업데이트",
      viewAll: "전체 보기",
      details: "상세",
      location: "위치",
      time: "시간",
      severity: "심각도",
      actions: "조치",
      immediateActions: "즉시 조치",
      operationalActions: "운영 조치",
      back: "돌아가기",
      backToDashboard: "대시보드로 돌아가기",
      search: "검색",
      filter: "필터",
      export: "내보내기",
      refresh: "새로고침",
      liveData: "실시간 데이터",
      systemOperational: "시스템 정상 운영중",
      statusActive: "활성",
      statusResponding: "대응중",
      statusResolved: "해결됨",
      statusPending: "대기중",
      statusDispatched: "출동",
      statusEnRoute: "이동중",
      statusOnScene: "현장도착",
      severityHigh: "높음",
      severityMedium: "보통",
      severityLow: "낮음",
    },
    landing: {
      title: "스마트 시티 통합 관제 플랫폼",
      subtitle: "Brunei Smart Nation 인프라 모니터링 시스템",
      disasterTitle: "재난 대응 관제",
      disasterDesc: "실시간 재난 모니터링 및 비상 대응 조정",
      waterTitle: "수도 누수 관제",
      waterDesc: "상수도 인프라 모니터링 및 누수 탐지",
      activeIncidents: "활성 사건",
      responseTeams: "대응팀",
      activeAlerts: "활성 알림",
      sensors: "센서",
      enterDashboard: "관제 대시보드 진입",
    },
    disaster: {
      title: "재난 대응 통합 관제",
      subtitle: "Emergency Response Command Center",
      totalIncidents: "총 사건",
      activeEmergencies: "활성 비상",
      deployedTeams: "출동 팀",
      affectedDistricts: "영향 지역",
      situationMap: "상황 지도",
      incidentOverview: "사건 개요",
      priorityIncidents: "우선 사건",
      responseTeams: "대응팀 현황",
      emergencyBroadcast: "비상 방송",
      shelterStatus: "대피소 현황",
      roadClosures: "도로 통제",
      infrastructureImpact: "인프라 영향",
      timeline: "상황 타임라인",
      weatherAlert: "기상 경보",
      heavyRainWarning: "호우 경보 발효중",
      floodRisk: "도시 침수 위험",
      evacuationOrder: "대피 명령",
      shelterOccupancy: "대피소 수용률",
      roadsClosed: "통제 도로",
      teamId: "팀 ID",
      teamType: "팀 유형",
      assignedIncident: "배정 사건",
      eta: "도착예정",
      incidentId: "사건 ID",
      incidentType: "사건 유형",
      district: "지역구",
      reportedTime: "신고 시간",
      flood: "침수",
      fire: "화재",
      rescue: "구조",
      medical: "의료",
      traffic: "교통",
      infrastructure: "인프라",
      fireTeam: "소방대",
      rescueTeam: "구조대",
      medicalTeam: "의료팀",
      utilityTeam: "시설팀",
      incidentList: "사건 목록",
      districtAlerts: "지역별 경보",
      activeIncidents: "활성 사고",
      evacuees: "대피 인원",
      capacityRate: "수용률",
      lastHour: "지난 1시간",
      teamsOnSceneSubtitle: "현장 4팀 / 이동 3팀",
      sectionsClosedCount: "4개 구간 통제중",
      bruneiMuaraRegion: "브루나이-무아라 전역",
      rainfall: "강수량",
      wind: "풍속",
      shelterFull: "만원",
      selectedWorkflow: "선택 사건 대응 절차",
      selectedTeams: "선택 사건 대응팀 현황",
      selectedTimeline: "선택 사건 상황 타임라인",
      noTeamAssigned: "배정된 대응팀이 없습니다.",
      bannerMessage:
        "브루나이-무아라 전 구역 호우경보 발효. 도시 침수 위험 증가. 비상대응팀 전면 출동.",
    },
    water: {
      title: "수도 누수 통합 관제",
      subtitle: "Water Infrastructure Monitoring System",
      totalAlerts: "총 알림",
      criticalLeaks: "위험 누수",
      activeSensors: "활성 센서",
      repairTeams: "수리팀",
      situationMap: "배관망 지도",
      alertOverview: "알림 개요",
      priorityAlerts: "우선 알림",
      sensorMonitoring: "센서 모니터링",
      pressureAnalysis: "압력 분석",
      leakAnalysis: "누수 분석",
      leakAnalysisDetail: "누수 분석 상세",
      leakAnalysisSubtitle: "압력·유량 기반 누수 이상 판정 및 근거 분석",
      leakageTimeline: "누수 타임라인",
      repairProgress: "수리 진행",
      supplyImpact: "공급 영향",
      riskZones: "위험 구역",
      pressureDrop: "압력 저하 감지",
      aiAnomaly: "AI 이상 탐지",
      correlatedSensors: "연관 센서",
      repairDispatched: "수리팀 출동",
      waterRerouting: "우회 급수 시작",
      sensorId: "센서 ID",
      pressure: "압력",
      flowRate: "유량",
      anomalyScore: "이상 점수",
      alertId: "알림 ID",
      alertType: "알림 유형",
      pipeline: "배관",
      affectedHouseholds: "영향 세대",
      detectedTime: "탐지 시간",
      leak: "누수",
      pressureAnomaly: "압력 이상",
      burstRisk: "파열 위험",
      qualityIssue: "수질 이상",
      maintenanceDue: "정비 예정",
    },
    scenario: {
      disasterBrief:
        "현재 브루나이-무아라 지역에 호우 경보가 발효 중입니다. 복수 지역에서 도시 침수 위험이 상승하고 있으며, 비상 대응팀이 출동 중입니다.",
      waterBrief:
        "키앙게 지역 주요 배관에서 급격한 압력 저하가 감지되었습니다. AI 시스템이 지하 누수 가능성을 분석 중이며, 수리팀이 현장으로 이동 중입니다.",
    },
    settings: {
      title: "설정",
      subtitle: "플랫폼 환경 및 시스템 구성",
      menu: "메뉴",
      lnbLabel: "설정 내비게이션",
      lnbPlaceholder: "메뉴 구성 예정",
      contentPlaceholder: "설정 콘텐츠 영역 — 차후 구성 예정",
      footer: "스마트 시티 통합 관제 플랫폼",
    },
  },
  en: {
    common: {
      dashboard: "Integrated Command Platform",
      status: "Status",
      normal: "Normal",
      warning: "Warning",
      critical: "Critical",
      emergency: "Emergency",
      active: "Active",
      inactive: "Inactive",
      pending: "Pending",
      dispatched: "Dispatched",
      onScene: "On Scene",
      resolved: "Resolved",
      lastUpdated: "Last Updated",
      viewAll: "View All",
      details: "Details",
      location: "Location",
      time: "Time",
      severity: "Severity",
      actions: "Actions",
      immediateActions: "Immediate Actions",
      operationalActions: "Operational Actions",
      back: "Back",
      backToDashboard: "Back to Dashboard",
      search: "Search",
      filter: "Filter",
      export: "Export",
      refresh: "Refresh",
      liveData: "Live Data",
      systemOperational: "System Operational",
      statusActive: "Active",
      statusResponding: "Responding",
      statusResolved: "Resolved",
      statusPending: "Pending",
      statusDispatched: "Dispatched",
      statusEnRoute: "En Route",
      statusOnScene: "On Scene",
      severityHigh: "High",
      severityMedium: "Medium",
      severityLow: "Low",
    },
    landing: {
      title: "Smart City Command Platform",
      subtitle: "Brunei Smart Nation Infrastructure Monitoring System",
      disasterTitle: "Disaster Response",
      disasterDesc:
        "Real-time disaster monitoring and emergency response coordination",
      waterTitle: "Water Leakage Control",
      waterDesc: "Water infrastructure monitoring and leak detection",
      activeIncidents: "Active Incidents",
      responseTeams: "Response Teams",
      activeAlerts: "Active Alerts",
      sensors: "Sensors",
      enterDashboard: "Enter Dashboard",
    },
    disaster: {
      title: "Disaster Response Command",
      subtitle: "Emergency Response Command Center",
      totalIncidents: "Total Incidents",
      activeEmergencies: "Active Emergencies",
      deployedTeams: "Deployed Teams",
      affectedDistricts: "Affected Districts",
      situationMap: "Situation Map",
      incidentOverview: "Incident Overview",
      priorityIncidents: "Priority Incidents",
      responseTeams: "Response Teams",
      emergencyBroadcast: "Emergency Broadcast",
      shelterStatus: "Shelter Status",
      roadClosures: "Road Closures",
      infrastructureImpact: "Infrastructure Impact",
      timeline: "Situation Timeline",
      weatherAlert: "Weather Alert",
      heavyRainWarning: "Heavy Rain Warning Active",
      floodRisk: "Urban Flood Risk",
      evacuationOrder: "Evacuation Order",
      shelterOccupancy: "Shelter Occupancy",
      roadsClosed: "Roads Closed",
      teamId: "Team ID",
      teamType: "Team Type",
      assignedIncident: "Assigned Incident",
      eta: "ETA",
      incidentId: "Incident ID",
      incidentType: "Incident Type",
      district: "District",
      reportedTime: "Reported Time",
      flood: "Flood",
      fire: "Fire",
      rescue: "Rescue",
      medical: "Medical",
      traffic: "Traffic",
      infrastructure: "Infrastructure",
      fireTeam: "Fire Team",
      rescueTeam: "Rescue Team",
      medicalTeam: "Medical Team",
      utilityTeam: "Utility Team",
      incidentList: "Incident List",
      districtAlerts: "District Alerts",
      activeIncidents: "Active Incidents",
      evacuees: "Evacuees",
      capacityRate: "Capacity",
      lastHour: "last hour",
      teamsOnSceneSubtitle: "4 on-scene / 3 en-route",
      sectionsClosedCount: "4 sections closed",
      bruneiMuaraRegion: "Brunei-Muara District",
      rainfall: "Rainfall",
      wind: "Wind",
      shelterFull: "Full",
      selectedWorkflow: "Response Workflow for Selected Incident",
      selectedTeams: "Response Teams for Selected Incident",
      selectedTimeline: "Timeline for Selected Incident",
      noTeamAssigned: "No response team assigned.",
      bannerMessage:
        "Heavy rain warning in effect for Brunei-Muara. Urban flood risk increasing. Emergency teams fully deployed.",
    },
    water: {
      title: "Water Leakage Command",
      subtitle: "Water Infrastructure Monitoring System",
      totalAlerts: "Total Alerts",
      criticalLeaks: "Critical Leaks",
      activeSensors: "Active Sensors",
      repairTeams: "Repair Teams",
      situationMap: "Map",
      alertOverview: "Alert Overview",
      priorityAlerts: "Priority Alerts",
      sensorMonitoring: "Sensor Monitoring",
      pressureAnalysis: "Pressure Analysis",
      leakAnalysis: "AI Analysis",
      leakAnalysisDetail: "AI Leak Analysis Detail",
      leakAnalysisSubtitle:
        "Leak anomaly verdict and evidence from pressure & flow data",
      leakageTimeline: "Leakage Timeline",
      repairProgress: "Repair Progress",
      supplyImpact: "Supply Impact",
      riskZones: "Risk Zones",
      pressureDrop: "Pressure Drop Detected",
      aiAnomaly: "AI Anomaly Detected",
      correlatedSensors: "Correlated Sensors",
      repairDispatched: "Repair Team Dispatched",
      waterRerouting: "Water Rerouting Initiated",
      sensorId: "Sensor ID",
      pressure: "Pressure",
      flowRate: "Flow Rate",
      anomalyScore: "Anomaly Score",
      alertId: "Alert ID",
      alertType: "Alert Type",
      pipeline: "Pipeline",
      affectedHouseholds: "Households",
      detectedTime: "Detected Time",
      leak: "Leak",
      pressureAnomaly: "Pressure Anomaly",
      burstRisk: "Burst Risk",
      qualityIssue: "Quality Issue",
      maintenanceDue: "Maintenance Due",
    },
    scenario: {
      disasterBrief:
        "A heavy rain warning is currently in effect for the Brunei-Muara district. Urban flood risk is increasing in multiple areas, and emergency response teams have been dispatched.",
      waterBrief:
        "A sudden pressure drop has been detected in the main pipeline of the Kiangge area. The AI system is analyzing potential underground leakage, and repair teams are en route.",
    },
    settings: {
      title: "Settings",
      subtitle: "Platform environment and system configuration",
      menu: "Menu",
      lnbLabel: "Settings navigation",
      lnbPlaceholder: "Menu coming soon",
      contentPlaceholder: "Settings content area — coming soon",
      footer: "Smart City Integrated Command Platform",
    },
  },
};

type I18nContextType = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
};

const I18nContext = createContext<I18nContextType | null>(null);

export function pickLocalized(
  language: Language,
  ko: string,
  en?: string,
): string {
  return language === "ko" ? ko : (en ?? ko);
}

export function formatHouseholds(
  language: Language,
  count: number | undefined | null,
): string {
  if (count == null) return "-";
  const formatted = count.toLocaleString();
  return language === "ko" ? `${formatted}세대` : `${formatted} households`;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");

  const t = useCallback(
    (key: string): string => {
      const keys = key.split(".");
      let value: string | TranslationDict = translations[language];

      for (const k of keys) {
        if (typeof value === "object" && k in value) {
          value = value[k];
        } else {
          return key;
        }
      }

      return typeof value === "string" ? value : key;
    },
    [language],
  );

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
