export type Severity = "critical" | "high" | "medium" | "low"
export type Status = "active" | "responding" | "resolved" | "pending" | "dispatched" | "en-route" | "on-scene"
export type IncidentType = "flood" | "fire" | "rescue" | "medical" | "traffic" | "infrastructure" | "landslide" | "gas-leak"
export type AlertType = "leak" | "pressure-anomaly" | "burst-risk" | "quality-issue" | "maintenance-due"
export type TeamType = "fire" | "rescue" | "medical" | "utility" | "hazmat" | "traffic"

export interface Incident {
  id: string
  title: string
  titleEn?: string
  type: IncidentType
  severity: Severity
  location: string
  district: string
  districtEn?: string
  coordinates: [number, number]
  time: string
  status: Status
  description?: string
  descriptionEn?: string
  affectedPopulation?: number
  assignedTeams?: string[]
}

export interface ResponseTeam {
  id: string
  team: string
  teamEn?: string
  type: TeamType
  incident: string
  location: string
  eta: string
  etaEn?: string
  status: Status
  coordinates: [number, number]
  members?: number
  equipment?: string[]
}

export interface LeakageAlert {
  id: string
  type: AlertType
  riskLevel: Severity
  district: string
  districtEn?: string
  dmaId?: string
  detectedTime: string
  estimatedCause: string
  estimatedCauseEn?: string
  status: Status
  coordinates: [number, number]
  pipelineId?: string
  estimatedLoss?: number
  affectedHouseholds?: number
}

export interface Sensor {
  id: string
  sensorId: string
  district: string
  dmaId?: string
  pipelineId?: string
  pressure: number
  flowRate: number
  battery: number
  anomalyScore?: number
  status: "normal" | "warning" | "critical" | "offline"
  coordinates: [number, number]
  lastReading?: string
}

export interface KpiData {
  label: string
  labelEn?: string
  value: string | number
  trend?: "up" | "down" | "stable"
  trendValue?: string
}

export interface PipeLine {
  id: string
  name?: string
  nameEn?: string
  coordinates: [number, number][]
  status: "normal" | "warning" | "critical"
  dmaId?: string
  pipeRole?: string
  monitoringStatus?: string
  diameter?: number
  age?: number
  material?: string
}

export interface Shelter {
  id: string
  name: string
  nameEn?: string
  district: string
  capacity: number
  occupancy: number
  coordinates: [number, number]
  status: "open" | "full" | "closed"
}

export interface RoadClosure {
  id: string
  road: string
  reason: string
  reasonEn?: string
  district: string
  coordinates: [number, number][]
  status: "active" | "clearing" | "reopened"
  estimatedClearTime?: string
}

export interface Infrastructure {
  id: string
  name: string
  nameEn?: string
  type: "power" | "water" | "communication" | "transport"
  district: string
  status: "operational" | "degraded" | "critical" | "offline"
  coordinates: [number, number]
  lastChecked?: string
}

export interface District {
  id: string
  name: string
  nameEn?: string
  coordinates: [number, number]
  incidentCount?: number
  alertCount?: number
  criticalCount?: number
  population?: number
}

export interface RepairTeam {
  id: string
  team: string
  teamEn?: string
  alertId: string
  location: string
  locationEn?: string
  eta: string
  etaEn?: string
  status: Status
  coordinates: [number, number]
  progress?: number
}
