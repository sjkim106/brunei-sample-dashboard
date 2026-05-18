import type { 
  Incident, 
  ResponseTeam, 
  LeakageAlert, 
  Sensor, 
  PipeLine,
  Shelter,
  RoadClosure,
  Infrastructure,
  District,
  RepairTeam
} from "@/types/dashboard"
import type { TimelineEvent } from "@/components/dashboard/incident-timeline"
import type { WorkflowStep } from "@/components/dashboard/response-workflow-tracker"
import type { AlertCluster } from "@/components/dashboard/alert-cluster-panel"
import type { InfrastructureItem } from "@/components/dashboard/infrastructure-status-panel"

// Brunei coordinates centered around Bandar Seri Begawan
const BRUNEI_CENTER: [number, number] = [4.9031, 114.9398]

// Districts in Brunei
export const districts: District[] = [
  { id: "D-001", name: "브루나이-무아라", nameEn: "Brunei-Muara", coordinates: [4.9031, 114.9398], incidentCount: 5, alertCount: 8, criticalCount: 3, population: 280000 },
  { id: "D-002", name: "투퉁", nameEn: "Tutong", coordinates: [4.8028, 114.6489], incidentCount: 2, alertCount: 3, criticalCount: 1, population: 48000 },
  { id: "D-003", name: "블라잇", nameEn: "Belait", coordinates: [4.5833, 114.2333], incidentCount: 3, alertCount: 4, criticalCount: 2, population: 69000 },
  { id: "D-004", name: "템부롱", nameEn: "Temburong", coordinates: [4.6167, 115.1500], incidentCount: 1, alertCount: 2, criticalCount: 0, population: 10000 },
]

// Heavy rainfall disaster scenario
export const disasterIncidents: Incident[] = [
  {
    id: "INC-001",
    title: "도시 침수 - 저지대 범람",
    titleEn: "Urban Flooding - Low-lying Area",
    type: "flood",
    severity: "critical",
    location: "Kampong Ayer",
    district: "브루나이-무아라",
    districtEn: "Brunei-Muara",
    coordinates: [4.8833, 114.9333],
    time: "14:32",
    status: "responding",
    description: "수위 급상승으로 주거지역 침수 진행중. 약 200세대 영향.",
    descriptionEn: "Rapid water level rise flooding residential areas. ~200 households affected.",
    affectedPopulation: 850,
    assignedTeams: ["TEAM-001", "TEAM-002"],
  },
  {
    id: "INC-002",
    title: "산사태 경보 - 경사면 불안정",
    titleEn: "Landslide Warning - Slope Instability",
    type: "landslide",
    severity: "high",
    location: "Bukit Shahbandar",
    district: "브루나이-무아라",
    districtEn: "Brunei-Muara",
    coordinates: [4.9567, 114.9123],
    time: "13:15",
    status: "active",
    description: "연속 강우로 경사면 균열 확인. 주변 도로 통제 필요.",
    descriptionEn: "Slope cracks confirmed after continuous rainfall. Road closure required.",
    affectedPopulation: 120,
    assignedTeams: ["TEAM-003"],
  },
  {
    id: "INC-003",
    title: "침수 구조 요청 - 차량 고립",
    titleEn: "Flood Rescue Request - Vehicle Stranded",
    type: "rescue",
    severity: "critical",
    location: "Jalan Kiarong",
    district: "브루나이-무아라",
    districtEn: "Brunei-Muara",
    coordinates: [4.9283, 114.9156],
    time: "14:45",
    status: "responding",
    description: "급류에 차량 3대 고립. 탑승자 7명 구조 필요.",
    descriptionEn: "3 vehicles stranded in fast current. 7 occupants require rescue.",
    affectedPopulation: 7,
    assignedTeams: ["TEAM-004"],
  },
  {
    id: "INC-004",
    title: "배수시설 역류 - 하수 범람",
    titleEn: "Drainage Overflow - Sewage Backup",
    type: "infrastructure",
    severity: "high",
    location: "Gadong",
    district: "브루나이-무아라",
    districtEn: "Brunei-Muara",
    coordinates: [4.9267, 114.9189],
    time: "12:20",
    status: "active",
    description: "배수 용량 초과로 상업지구 도로 침수.",
    descriptionEn: "Commercial district roads flooded due to drainage capacity exceeded.",
    affectedPopulation: 2500,
    assignedTeams: ["TEAM-005"],
  },
  {
    id: "INC-005",
    title: "정전 발생 - 변전소 침수",
    titleEn: "Power Outage - Substation Flooded",
    type: "infrastructure",
    severity: "high",
    location: "Berakas",
    district: "브루나이-무아라",
    districtEn: "Brunei-Muara",
    coordinates: [4.9678, 114.9567],
    time: "13:50",
    status: "responding",
    description: "변전소 침수로 3개 구역 전력 공급 중단.",
    descriptionEn: "Substation flooded; power supply interrupted in 3 zones.",
    affectedPopulation: 4200,
    assignedTeams: ["TEAM-006"],
  },
  {
    id: "INC-006",
    title: "응급환자 이송 요청",
    titleEn: "Emergency Medical Transport",
    type: "medical",
    severity: "critical",
    location: "Kg. Sungai Kebun",
    district: "브루나이-무아라",
    districtEn: "Brunei-Muara",
    coordinates: [4.8712, 114.9456],
    time: "15:05",
    status: "dispatched",
    description: "침수 지역 내 노약자 응급 상황 발생.",
    descriptionEn: "Medical emergency involving elderly person in flooded area.",
    affectedPopulation: 3,
    assignedTeams: ["TEAM-007"],
  },
]

export const responseTeams: ResponseTeam[] = [
  {
    id: "TEAM-001",
    team: "수난구조대 Alpha",
    teamEn: "Water Rescue Team Alpha",
    type: "rescue",
    incident: "INC-001",
    location: "Kampong Ayer",
    eta: "현장 도착",
    etaEn: "On scene",
    status: "on-scene",
    coordinates: [4.8845, 114.9320],
    members: 8,
    equipment: ["고무보트 2대", "수중펌프"],
  },
  {
    id: "TEAM-002",
    team: "수난구조대 Bravo",
    teamEn: "Water Rescue Team Bravo",
    type: "rescue",
    incident: "INC-001",
    location: "Kampong Ayer",
    eta: "3분",
    etaEn: "3 min",
    status: "en-route",
    coordinates: [4.8912, 114.9278],
    members: 6,
    equipment: ["고무보트 1대"],
  },
  {
    id: "TEAM-003",
    team: "지반안전팀 Charlie",
    teamEn: "Geotechnical Team Charlie",
    type: "utility",
    incident: "INC-002",
    location: "Bukit Shahbandar",
    eta: "현장 도착",
    etaEn: "On scene",
    status: "on-scene",
    coordinates: [4.9560, 114.9130],
    members: 4,
    equipment: ["지반탐사장비", "안전차단기"],
  },
  {
    id: "TEAM-004",
    team: "긴급구조대 Delta",
    teamEn: "Emergency Rescue Team Delta",
    type: "rescue",
    incident: "INC-003",
    location: "Jalan Kiarong",
    eta: "2분",
    etaEn: "2 min",
    status: "en-route",
    coordinates: [4.9270, 114.9140],
    members: 6,
    equipment: ["구조차량", "유압절단기"],
  },
  {
    id: "TEAM-005",
    team: "시설복구팀 Echo",
    teamEn: "Utility Recovery Team Echo",
    type: "utility",
    incident: "INC-004",
    location: "Gadong",
    eta: "현장 도착",
    etaEn: "On scene",
    status: "on-scene",
    coordinates: [4.9275, 114.9195],
    members: 5,
    equipment: ["배수펌프", "하수처리장비"],
  },
  {
    id: "TEAM-006",
    team: "전력복구팀 Foxtrot",
    teamEn: "Power Recovery Team Foxtrot",
    type: "utility",
    incident: "INC-005",
    location: "Berakas",
    eta: "5분",
    etaEn: "5 min",
    status: "en-route",
    coordinates: [4.9650, 114.9540],
    members: 4,
    equipment: ["발전차", "전기안전장비"],
  },
  {
    id: "TEAM-007",
    team: "응급의료팀 Golf",
    teamEn: "Emergency Medical Team Golf",
    type: "medical",
    incident: "INC-006",
    location: "Kg. Sungai Kebun",
    eta: "8분",
    etaEn: "8 min",
    status: "dispatched",
    coordinates: [4.8900, 114.9380],
    members: 3,
    equipment: ["응급구급차", "의료장비"],
  },
]

// Shelters
export const shelters: Shelter[] = [
  { id: "SH-001", name: "브루나이 실내체육관", nameEn: "Brunei Indoor Stadium", district: "브루나이-무아라", capacity: 500, occupancy: 234, coordinates: [4.9412, 114.9234], status: "open" },
  { id: "SH-002", name: "가동 커뮤니티센터", nameEn: "Gadong Community Center", district: "브루나이-무아라", capacity: 200, occupancy: 178, coordinates: [4.9289, 114.9167], status: "open" },
  { id: "SH-003", name: "베라카스 학교", nameEn: "Berakas School", district: "브루나이-무아라", capacity: 150, occupancy: 150, coordinates: [4.9623, 114.9512], status: "full" },
  { id: "SH-004", name: "키앙게 모스크", nameEn: "Kiangge Mosque", district: "브루나이-무아라", capacity: 100, occupancy: 45, coordinates: [4.9156, 114.9256], status: "open" },
]

// Road Closures
export const roadClosures: RoadClosure[] = [
  { id: "RC-001", road: "Jalan Tutong (Km 3-5)", reason: "침수로 통행 불가", reasonEn: "Flooded - Impassable", district: "브루나이-무아라", coordinates: [[4.9156, 114.8956], [4.9234, 114.8878]], status: "active" },
  { id: "RC-002", road: "Jalan Kiarong", reason: "구조작업 진행중", reasonEn: "Rescue Operation in Progress", district: "브루나이-무아라", coordinates: [[4.9283, 114.9156], [4.9312, 114.9189]], status: "active" },
  { id: "RC-003", road: "Bukit Shahbandar Road", reason: "산사태 위험", reasonEn: "Landslide Risk", district: "브루나이-무아라", coordinates: [[4.9567, 114.9123], [4.9612, 114.9167]], status: "active" },
  { id: "RC-004", road: "Kampong Ayer Bridge", reason: "구조적 점검 필요", reasonEn: "Structural Inspection Required", district: "브루나이-무아라", coordinates: [[4.8833, 114.9333], [4.8867, 114.9367]], status: "clearing" },
]

// Infrastructure status
export const infrastructureStatus: Infrastructure[] = [
  { id: "INF-001", name: "베라카스 변전소", nameEn: "Berakas Substation", type: "power", district: "브루나이-무아라", status: "critical", coordinates: [4.9678, 114.9567], lastChecked: "15:10" },
  { id: "INF-002", name: "가동 통신탑", nameEn: "Gadong Communication Tower", type: "communication", district: "브루나이-무아라", status: "operational", coordinates: [4.9245, 114.9178], lastChecked: "15:05" },
  { id: "INF-003", name: "중앙 정수장", nameEn: "Central Water Treatment", type: "water", district: "브루나이-무아라", status: "degraded", coordinates: [4.9031, 114.9398], lastChecked: "14:55" },
  { id: "INF-004", name: "BSB 버스터미널", nameEn: "BSB Bus Terminal", type: "transport", district: "브루나이-무아라", status: "offline", coordinates: [4.8912, 114.9278], lastChecked: "14:30" },
  { id: "INF-005", name: "키앙게 펌프장", nameEn: "Kiangge Pump Station", type: "water", district: "브루나이-무아라", status: "operational", coordinates: [4.9156, 114.9256], lastChecked: "15:12" },
]

// Disaster Timeline
export const disasterTimeline: TimelineEvent[] = [
  { id: "TL-001", time: "06:00", title: "기상청 호우예비주의보 발효", titleEn: "Heavy Rain Advisory Issued", type: "alert" },
  { id: "TL-002", time: "09:30", title: "호우주의보 -> 경보 격상", titleEn: "Upgraded to Heavy Rain Warning", type: "critical" },
  { id: "TL-003", time: "11:45", title: "캄퐁 아예르 저지대 침수 시작", titleEn: "Flooding Begins in Kampong Ayer", type: "alert" },
  { id: "TL-004", time: "12:20", title: "가동 배수시설 역류 신고", titleEn: "Gadong Drainage Backflow Reported", type: "alert" },
  { id: "TL-005", time: "13:15", title: "부킷 샤반다르 산사태 경보", titleEn: "Bukit Shahbandar Landslide Warning", type: "critical" },
  { id: "TL-006", time: "13:50", title: "베라카스 변전소 침수 보고", titleEn: "Berakas Substation Flooding Reported", type: "critical" },
  { id: "TL-007", time: "14:00", title: "비상대응팀 전면 출동", titleEn: "Full Emergency Response Deployment", type: "dispatch", isLatest: false },
  { id: "TL-008", time: "14:32", title: "캄퐁 아예르 대규모 침수", titleEn: "Major Flooding in Kampong Ayer", type: "critical", isLatest: false },
  { id: "TL-009", time: "14:45", title: "차량 고립 구조요청 접수", titleEn: "Vehicle Stranding Rescue Request", type: "alert" },
  { id: "TL-010", time: "15:10", title: "대피소 3개소 운영 시작", titleEn: "3 Shelters Now Operational", type: "dispatch", isLatest: true },
]

// Disaster response workflow
export const disasterWorkflow: WorkflowStep[] = [
  { id: "WF-001", label: "상황 인지 및 경보 발령", labelEn: "Situation Awareness & Alert Issued", status: "completed", time: "09:30" },
  { id: "WF-002", label: "비상대응팀 소집", labelEn: "Emergency Team Mobilization", status: "completed", time: "10:00" },
  { id: "WF-003", label: "현장 상황 평가", labelEn: "On-site Assessment", status: "completed", time: "11:00" },
  { id: "WF-004", label: "구조 작업 진행", labelEn: "Rescue Operations in Progress", status: "current", time: "14:32" },
  { id: "WF-005", label: "대피소 운영", labelEn: "Shelter Operations", status: "current", time: "15:10" },
  { id: "WF-006", label: "인프라 복구", labelEn: "Infrastructure Recovery", status: "pending" },
  { id: "WF-007", label: "상황 종료 및 복귀", labelEn: "Stand Down & Recovery", status: "pending" },
]

// ============ WATER LEAKAGE SCENARIO (Brunei DMA sample data) ============

export {
  leakageAlerts,
  sensors,
  pipeLines,
  waterInfrastructure,
  waterAlertClusters,
  waterTimeline,
  waterWorkflowByAlert,
  waterWorkflow,
  dmaZones,
  dmaTimeseries,
  getTimeseriesForDma,
  getAggregatedTimeseries,
  getNetworkKpis,
  getDmaById,
} from "@/lib/sample-data"

import { leakageAlerts as _leakageAlerts } from "@/lib/sample-data"
import type { RepairTeam } from "@/types/dashboard"

export const repairTeams: RepairTeam[] = _leakageAlerts
  .filter((a) => a.riskLevel === "critical" || a.status === "responding")
  .slice(0, 4)
  .map((alert, i) => ({
    id: `REP-${String(i + 1).padStart(3, "0")}`,
    team: `긴급수리팀 ${String.fromCharCode(65 + i)}`,
    teamEn: `Emergency Repair Team ${String.fromCharCode(65 + i)}`,
    alertId: alert.id,
    location: alert.district,
    locationEn: alert.districtEn ?? alert.district,
    eta: i === 0 ? "현장 도착" : `${5 + i * 3}분`,
    etaEn: i === 0 ? "On scene" : `${5 + i * 3} min`,
    status: i === 0 ? "on-scene" : i === 1 ? "en-route" : "dispatched",
    coordinates: [
      alert.coordinates[0] + 0.001 * i,
      alert.coordinates[1] + 0.001 * i,
    ] as [number, number],
    progress: i === 0 ? 40 : 0,
  }))

// Disaster alert clusters
export const disasterAlertClusters: AlertCluster[] = [
  { id: "DA-01", district: "캄퐁 아예르", districtEn: "Kampong Ayer", alertCount: 3, criticalCount: 2, lat: 4.8833, lng: 114.9333, topAlert: "대규모 침수 진행", topAlertEn: "Major Flooding in Progress" },
  { id: "DA-02", district: "부킷 샤반다르", districtEn: "Bukit Shahbandar", alertCount: 2, criticalCount: 1, lat: 4.9567, lng: 114.9123, topAlert: "산사태 경보", topAlertEn: "Landslide Warning" },
  { id: "DA-03", district: "가동", districtEn: "Gadong", alertCount: 2, criticalCount: 1, lat: 4.9267, lng: 114.9189, topAlert: "배수 역류", topAlertEn: "Drainage Backflow" },
  { id: "DA-04", district: "베라카스", districtEn: "Berakas", alertCount: 2, criticalCount: 1, lat: 4.9678, lng: 114.9567, topAlert: "변전소 침수", topAlertEn: "Substation Flooded" },
  { id: "DA-05", district: "키아롱", districtEn: "Kiarong", alertCount: 1, criticalCount: 1, lat: 4.9283, lng: 114.9156, topAlert: "차량 고립 구조", topAlertEn: "Vehicle Stranding Rescue" },
]

// KPIs
export const disasterKpis = [
  { label: "활성 사고", labelEn: "Active Incidents", value: 6, trend: "up" as const, trendValue: "+3" },
  { label: "긴급 경보", labelEn: "Emergency Alerts", value: 4, trend: "up" as const, trendValue: "+2" },
  { label: "출동 팀", labelEn: "Deployed Teams", value: 7, trend: "up" as const, trendValue: "+4" },
  { label: "대피 인원", labelEn: "Evacuees", value: "607", trend: "up" as const, trendValue: "+185" },
]

export const waterKpis = [
  { label: "누수 경보", labelEn: "Leak Alerts", value: 5, trend: "up" as const, trendValue: "+2" },
  { label: "위험 구역", labelEn: "Risk Zones", value: 3, trend: "up" as const, trendValue: "+1" },
  { label: "영향 세대", labelEn: "Affected Households", value: "3,000", trend: "up" as const, trendValue: "+800" },
  { label: "추정 손실량", labelEn: "Est. Water Loss", value: "650 m³/h", trend: "up" as const, trendValue: "+120" },
]

export { mapCenter } from "@/lib/sample-data"

export {
  DEFAULT_WATER_MAP_LAYERS,
  mapValves,
  mapFlowMeters,
  mapReservoirs,
  mapPrvStations,
} from "@/lib/sample-data/map-layers"
export type { WaterMapLayers, WaterMapLayerId, ChoroplethMode } from "@/lib/sample-data/map-layers"

/** Korean district/area names → English labels */
export const districtEnMap: Record<string, string> = {
  "키앙게": "Kiangge",
  "가동": "Gadong",
  "베라카스": "Berakas",
  "캄퐁 아예르": "Kampong Ayer",
  "투퉁": "Tutong",
  "무아라": "Muara",
  "브루나이-무아라": "Brunei-Muara",
}
