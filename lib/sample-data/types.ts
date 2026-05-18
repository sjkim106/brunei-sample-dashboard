import type { Severity, Status, AlertType } from "@/types/dashboard"

export type DmaRiskLevel = "LOW" | "MEDIUM" | "HIGH"

export type DmaZone = {
  id: string
  name: string
  nameKo: string
  district: string
  population: number
  connectionCount: number
  avgPressureBar: number
  inflowMld: number
  nrwPercent: number
  mnfLps: number
  riskLevel: DmaRiskLevel
  polygon: [number, number][]
  centroid: [number, number]
}

export type DmaTimeseriesPoint = {
  timestamp: string
  dmaId: string
  flowLps: number
  pressureBar: number
  mnfLps: number
  alarmStatus: string
}

export type NetworkKpis = {
  totalLossM3d: number
  avgNrwPercent: number
  maxNrwPercent: number
  highRiskDmaCount: number
  totalConnections: number
  avgPressureBar: number
}

export type GeoFeature<P> = {
  type: "Feature"
  properties: P
  geometry: { type: string; coordinates: unknown }
}

export type GeoCollection<P> = {
  type: "FeatureCollection"
  features: GeoFeature<P>[]
}

export function mapSeverity(s: string): Severity {
  const u = s.toUpperCase()
  if (u === "HIGH" || u === "CRITICAL") return "critical"
  if (u === "MEDIUM" || u === "WARNING") return "high"
  if (u === "LOW") return "low"
  return "medium"
}

export function mapSensorStatus(alarm: string): "normal" | "warning" | "critical" | "offline" {
  const u = alarm.toUpperCase()
  if (u === "CRITICAL") return "critical"
  if (u === "WARNING") return "warning"
  if (u === "OFFLINE") return "offline"
  return "normal"
}

export function mapRepairStatus(status: string): Status {
  const u = status.toUpperCase()
  if (u === "CLOSED" || u === "RESOLVED") return "resolved"
  if (u === "REPAIR_SCHEDULED" || u === "IN_PROGRESS") return "responding"
  if (u === "DISPATCHED") return "dispatched"
  return "active"
}

export function mapAlertType(method: string): AlertType {
  const m = method.toLowerCase()
  if (m.includes("mnf") || m.includes("pressure")) return "pressure-anomaly"
  if (m.includes("ai")) return "leak"
  if (m.includes("acoustic")) return "leak"
  return "burst-risk"
}
