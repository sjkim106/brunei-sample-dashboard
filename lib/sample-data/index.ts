import type { LeakageAlert, Sensor, PipeLine } from "@/types/dashboard"
import type { AlertCluster } from "@/components/dashboard/alert-cluster-panel"
import type { InfrastructureItem } from "@/components/dashboard/infrastructure-status-panel"
import type { TimelineEvent } from "@/components/dashboard/incident-timeline"
import type { WorkflowStep } from "@/components/dashboard/response-workflow-tracker"
import type { InfraIconType } from "@/components/icons/dashboard-icons"

import dmaBoundaryGeo from "@/lib/sample-data/geo/dma_boundary.json"
import leakEventGeo from "@/lib/sample-data/geo/leak_event.json"
import pressureSensorGeo from "@/lib/sample-data/geo/pressure_sensor.json"
import pipeNetworkGeo from "@/lib/sample-data/geo/pipe_network.json"
import reservoirGeo from "@/lib/sample-data/geo/reservoir.json"
import prvStationGeo from "@/lib/sample-data/geo/prv_station.json"
import flowMeterGeo from "@/lib/sample-data/geo/flow_meter.json"
import timeseriesRaw from "@/lib/sample-data/timeseries.json"

import {
  type DmaZone,
  type DmaTimeseriesPoint,
  type NetworkKpis,
  type GeoCollection,
  mapSeverity,
  mapSensorStatus,
  mapRepairStatus,
  mapAlertType,
} from "./types"

// --- Geo helpers ---

function toLatLng(lng: number, lat: number): [number, number] {
  return [lat, lng]
}

function pointCoords(coords: number[]): [number, number] {
  return toLatLng(coords[0], coords[1])
}

/** Point at fraction t along a GeoJSON LineString ([lng, lat][]). */
function pointOnPipeLine(coords: number[][], t: number): [number, number] {
  const n = coords.length
  if (n < 2) return pointCoords(coords[0] ?? [0, 0])
  const segments: { i: number; len: number }[] = []
  let total = 0
  for (let i = 0; i < n - 1; i++) {
    const [lng0, lat0] = coords[i]
    const [lng1, lat1] = coords[i + 1]
    const len = Math.hypot(lng1 - lng0, lat1 - lat0)
    segments.push({ i, len })
    total += len
  }
  if (total === 0) return pointCoords(coords[0])
  let target = Math.max(0, Math.min(1, t)) * total
  for (const seg of segments) {
    if (target <= seg.len || seg === segments[segments.length - 1]) {
      const u = seg.len > 0 ? target / seg.len : 0
      const [lng0, lat0] = coords[seg.i]
      const [lng1, lat1] = coords[seg.i + 1]
      return toLatLng(lng0 + (lng1 - lng0) * u, lat0 + (lat1 - lat0) * u)
    }
    target -= seg.len
  }
  return pointCoords(coords[n - 1])
}

function ringToLatLng(ring: number[][]): [number, number][] {
  return ring.map(([lng, lat]) => toLatLng(lng, lat))
}

function polygonCentroid(ring: [number, number][]): [number, number] {
  if (!ring.length) return [4.9031, 114.9398]
  const sum = ring.reduce((acc, [lat, lng]) => [acc[0] + lat, acc[1] + lng], [0, 0])
  return [sum[0] / ring.length, sum[1] / ring.length]
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })
  } catch {
    return iso.slice(11, 16)
  }
}

// --- DMA boundaries ---

type DmaProps = {
  dma_id: string
  dma_name: string
  district: string
  population: number
  connection_count: number
  avg_pressure_bar: number
  inflow_mld: number
  nrw_percent: number
  mnf_lps: number
  risk_level: string
}

const dmaCollection = dmaBoundaryGeo as GeoCollection<DmaProps>

export const dmaZones: DmaZone[] = dmaCollection.features.map((f) => {
  const ring = (f.geometry.coordinates as number[][][])[0]
  const polygon = ringToLatLng(ring)
  return {
    id: f.properties.dma_id,
    name: f.properties.dma_name,
    nameKo: f.properties.dma_name,
    district: f.properties.district,
    population: f.properties.population,
    connectionCount: f.properties.connection_count,
    avgPressureBar: f.properties.avg_pressure_bar,
    inflowMld: f.properties.inflow_mld,
    nrwPercent: f.properties.nrw_percent,
    mnfLps: f.properties.mnf_lps,
    riskLevel: f.properties.risk_level as DmaZone["riskLevel"],
    polygon,
    centroid: polygonCentroid(polygon),
  }
})

const dmaById = new Map(dmaZones.map((d) => [d.id, d]))

export function getDmaById(dmaId: string): DmaZone | undefined {
  return dmaById.get(dmaId)
}

export const mapCenter: [number, number] = polygonCentroid(
  dmaZones.flatMap((d) => d.polygon)
)

// --- Pipelines ---

type PipeProps = {
  pipe_id: string
  dma_id: string
  status: string
  diameter_mm: number
  install_year: number
  material?: string
  pipe_role?: string
  monitoring_status?: string
  is_dma_inlet?: string
  is_dma_outlet?: string
}

const pipeCollection = pipeNetworkGeo as GeoCollection<PipeProps>

const pipesByDma = new Map<string, string[]>()
pipeCollection.features.forEach((f) => {
  const list = pipesByDma.get(f.properties.dma_id) ?? []
  list.push(f.properties.pipe_id)
  pipesByDma.set(f.properties.dma_id, list)
})

function pipeStatusFromMonitoring(
  monitoring?: string
): "normal" | "warning" | "critical" {
  const u = (monitoring ?? "NORMAL").toUpperCase()
  if (u === "CRITICAL" || u === "LEAK_DETECTED") return "critical"
  if (u === "LEAK_RISK" || u === "WARNING") return "warning"
  return "normal"
}

export const pipeLines: PipeLine[] = pipeCollection.features.map((f) => {
  const coords = (f.geometry.coordinates as number[][]).map(([lng, lat]) =>
    toLatLng(lng, lat)
  )
  return {
    id: f.properties.pipe_id,
    name: f.properties.pipe_id,
    nameEn: f.properties.pipe_id,
    coordinates: coords,
    status: pipeStatusFromMonitoring(f.properties.monitoring_status),
    dmaId: f.properties.dma_id,
    pipeRole: f.properties.pipe_role,
    monitoringStatus: f.properties.monitoring_status,
    diameter: f.properties.diameter_mm,
    age: new Date().getFullYear() - f.properties.install_year,
    material: f.properties.material,
  }
})

const pipeById = new Map(pipeLines.map((p) => [p.id, p]))

const pipeLineCoordsById = new Map(
  pipeCollection.features.map((f) => [
    f.properties.pipe_id,
    f.geometry.coordinates as number[][],
  ])
)

function primaryPipeForDma(dmaId: string): string | undefined {
  return pipesByDma.get(dmaId)?.[0]
}

function coordsOnPipe(
  pipeId: string | undefined,
  chainageT: number,
  fallbackLngLat: number[]
): [number, number] {
  if (!pipeId) return pointCoords(fallbackLngLat)
  const line = pipeLineCoordsById.get(pipeId)
  if (!line?.length) return pointCoords(fallbackLngLat)
  return pointOnPipeLine(line, chainageT)
}

// --- Leak events ---

type LeakProps = {
  leak_id: string
  dma_id: string
  pipe_id?: string
  chainage_t?: number | string
  severity: string
  estimated_loss_m3d: number
  detection_method: string
  repair_status: string
  pipe_material: string
  pipe_diameter_mm: number
  start_time: string
}

const leakCollection = leakEventGeo as GeoCollection<LeakProps>

const openLeakChainageByPipe = new Map<string, number>()
for (const f of leakCollection.features) {
  const st = f.properties.repair_status
  if (st !== "CLOSED" && st !== "RESOLVED" && f.properties.pipe_id) {
    openLeakChainageByPipe.set(
      f.properties.pipe_id,
      parseFloat(String(f.properties.chainage_t ?? 0.45))
    )
  }
}

function resolveSensorTelemetry(
  pipeId: string | undefined,
  chainageT: number,
  baseAlarm: string,
  pressure: number
): { alarm: string; pressure: number } {
  const leakT = pipeId ? openLeakChainageByPipe.get(pipeId) : undefined
  if (leakT != null) {
    if (Math.abs(chainageT - leakT) < 0.18) {
      return {
        alarm: "CRITICAL",
        pressure: Math.round(pressure * 0.72 * 100) / 100,
      }
    }
    return {
      alarm: "WARNING",
      pressure: Math.round(pressure * 0.88 * 100) / 100,
    }
  }
  if (pipeId) {
    const pipeProps = pipeCollection.features.find(
      (p) => p.properties.pipe_id === pipeId
    )?.properties
    if (
      pipeProps?.monitoring_status === "LEAK_RISK" &&
      baseAlarm.toUpperCase() === "NORMAL"
    ) {
      return {
        alarm: "WARNING",
        pressure: Math.round(pressure * 0.92 * 100) / 100,
      }
    }
  }
  return { alarm: baseAlarm, pressure }
}

export const leakageAlerts: LeakageAlert[] = leakCollection.features.map((f) => {
  const dma = dmaById.get(f.properties.dma_id)
  const pipeId = f.properties.pipe_id ?? primaryPipeForDma(f.properties.dma_id)
  const chainageT =
    f.properties.chainage_t != null && f.properties.chainage_t !== ""
      ? parseFloat(String(f.properties.chainage_t))
      : 0.45
  const [lat, lng] = coordsOnPipe(
    pipeId,
    Number.isFinite(chainageT) ? chainageT : 0.45,
    f.geometry.coordinates as number[]
  )
  const lossM3h = Math.round((f.properties.estimated_loss_m3d / 24) * 10) / 10
  return {
    id: f.properties.leak_id,
    type: mapAlertType(f.properties.detection_method),
    riskLevel: mapSeverity(f.properties.severity),
    district: dma?.name ?? f.properties.dma_id,
    districtEn: dma?.name ?? f.properties.dma_id,
    dmaId: f.properties.dma_id,
    detectedTime: formatTime(f.properties.start_time),
    estimatedCause: `${f.properties.pipe_id ?? ""} · ${f.properties.detection_method} · ${f.properties.pipe_material} Ø${f.properties.pipe_diameter_mm}mm`,
    estimatedCauseEn: `${f.properties.pipe_id ?? ""} · ${f.properties.detection_method} · ${f.properties.pipe_material} Ø${f.properties.pipe_diameter_mm}mm`,
    status: mapRepairStatus(f.properties.repair_status),
    coordinates: [lat, lng],
    pipelineId: pipeId,
    estimatedLoss: lossM3h,
    affectedHouseholds: dma
      ? Math.round(dma.connectionCount * 0.15)
      : undefined,
  }
})

// Extend LeakageAlert with dmaId in types - I'll add optional dmaId to types/dashboard.ts

// --- Pressure sensors ---

type SensorProps = {
  sensor_id: string
  dma_id: string
  pipe_id?: string
  chainage_t?: number | string
  pressure_bar: number
  alarm_status: string
  last_update: string
}

const sensorCollection = pressureSensorGeo as GeoCollection<SensorProps>

function anomalyFromAlarm(alarm: string, pressure: number): number {
  const u = alarm.toUpperCase()
  if (u === "CRITICAL") return 92
  if (u === "WARNING") return 72
  if (pressure < 3.2) return 65
  return 25
}

export const sensors: Sensor[] = sensorCollection.features.map((f, idx) => {
  const dma = dmaById.get(f.properties.dma_id)
  const pipeId = f.properties.pipe_id ?? primaryPipeForDma(f.properties.dma_id)
  const chainageT =
    f.properties.chainage_t != null && f.properties.chainage_t !== ""
      ? parseFloat(String(f.properties.chainage_t))
      : 0.4
  const chainage = Number.isFinite(chainageT) ? chainageT : 0.4
  const [lat, lng] = coordsOnPipe(pipeId, chainage, f.geometry.coordinates as number[])
  const { alarm, pressure } = resolveSensorTelemetry(
    pipeId,
    chainage,
    f.properties.alarm_status,
    f.properties.pressure_bar
  )
  const status = mapSensorStatus(alarm)
  return {
    id: `SEN-${idx + 1}`,
    sensorId: f.properties.sensor_id,
    district: dma?.name ?? f.properties.dma_id,
    pipelineId: pipeId,
    pressure,
    flowRate: Math.round(pressure * 45),
    battery: 78 + (idx % 20),
    anomalyScore: anomalyFromAlarm(alarm, pressure),
    status,
    coordinates: [lat, lng],
    lastReading: formatTime(f.properties.last_update),
    dmaId: f.properties.dma_id,
  }
})

// --- Infrastructure ---

type ReservoirProps = {
  reservoir_id: string
  dma_id: string
  capacity_ml: number
  level_percent: number
  status: string
}

type PrvProps = {
  prv_id: string
  dma_id: string
  inlet_pressure_bar: number
  outlet_pressure_bar: number
  status: string
}

type FlowMeterProps = {
  meter_id: string
  dma_id: string
  current_flow_lps: number
  status: string
}

function infraStatusFromLevel(level: number): InfrastructureItem["status"] {
  if (level < 30) return "critical"
  if (level < 50) return "degraded"
  return "operational"
}

const reservoirItems: InfrastructureItem[] = (
  reservoirGeo as GeoCollection<ReservoirProps>
).features.map((f) => {
  const dma = dmaById.get(f.properties.dma_id)
  return {
    id: f.properties.reservoir_id,
    name: `${dma?.name ?? f.properties.dma_id} 저수지`,
    nameEn: `${dma?.name ?? f.properties.dma_id} Reservoir`,
    iconType: "reservoir" as InfraIconType,
    district: dma?.name,
    status: infraStatusFromLevel(f.properties.level_percent),
    location: dma?.name,
    locationEn: dma?.name,
    lastChecked: formatTime("2026-05-12T10:00:00Z"),
    details: `수위 ${f.properties.level_percent}%`,
    detailsEn: `Level ${f.properties.level_percent}%`,
  }
})

const prvItems: InfrastructureItem[] = (
  prvStationGeo as GeoCollection<PrvProps>
).features.map((f) => {
  const dma = dmaById.get(f.properties.dma_id)
  const unstable = f.properties.outlet_pressure_bar < 2.5
  return {
    id: f.properties.prv_id,
    name: `${dma?.name ?? f.properties.dma_id} 가압장`,
    nameEn: `${dma?.name ?? f.properties.dma_id} PRV Station`,
    iconType: "booster-station" as InfraIconType,
    district: dma?.name,
    status: unstable ? "critical" : f.properties.status === "ONLINE" ? "operational" : "degraded",
    location: dma?.name,
    locationEn: dma?.name,
    lastChecked: "10:00",
    details: `입구 ${f.properties.inlet_pressure_bar} / 출구 ${f.properties.outlet_pressure_bar} bar`,
    detailsEn: `In ${f.properties.inlet_pressure_bar} / Out ${f.properties.outlet_pressure_bar} bar`,
  }
})

const flowMeterItems: InfrastructureItem[] = (
  flowMeterGeo as GeoCollection<FlowMeterProps>
).features.slice(0, 8).map((f) => {
  const dma = dmaById.get(f.properties.dma_id)
  return {
    id: f.properties.meter_id,
    name: `${dma?.name ?? f.properties.dma_id} 유량계`,
    nameEn: `${dma?.name ?? f.properties.dma_id} Flow Meter`,
    iconType: "pump-station" as InfraIconType,
    district: dma?.name,
    status: f.properties.status === "ONLINE" ? "operational" : "offline",
    location: dma?.name,
    locationEn: dma?.name,
    lastChecked: "10:00",
    details: `${f.properties.current_flow_lps} L/s`,
    detailsEn: `${f.properties.current_flow_lps} L/s`,
  }
})

export const waterInfrastructure: InfrastructureItem[] = [
  ...reservoirItems,
  ...prvItems,
  ...flowMeterItems,
]

// --- Alert clusters (DMA aggregates) ---

export const waterAlertClusters: AlertCluster[] = dmaZones.map((dma) => {
  const dmaLeaks = leakageAlerts.filter((a) => a.dmaId === dma.id)
  const criticalCount = dmaLeaks.filter((a) => a.riskLevel === "critical").length
  const top = [...dmaLeaks].sort(
    (a, b) =>
      ({ critical: 0, high: 1, medium: 2, low: 3 }[a.riskLevel] ?? 9) -
      ({ critical: 0, high: 1, medium: 2, low: 3 }[b.riskLevel] ?? 9)
  )[0]
  return {
    id: dma.id,
    district: dma.name,
    districtEn: dma.name,
    alertCount: dmaLeaks.length,
    criticalCount,
    lat: dma.centroid[0],
    lng: dma.centroid[1],
    topAlert: top?.estimatedCause,
    topAlertEn: top?.estimatedCauseEn,
    nrwPercent: dma.nrwPercent,
    riskLevel: dma.riskLevel,
  }
})

// --- Timeseries ---

export const dmaTimeseries: DmaTimeseriesPoint[] = (
  timeseriesRaw as Array<Record<string, string>>
).map((row) => ({
  timestamp: row.timestamp,
  dmaId: row.dma_id,
  flowLps: parseFloat(row.flow_lps),
  pressureBar: parseFloat(row.pressure_bar),
  mnfLps: parseFloat(row.mnf_lps),
  alarmStatus: (row.alarm_status ?? row["alarm_status\r"] ?? "NORMAL").replace(/\r/g, "").trim(),
}))

export function getTimeseriesForDma(dmaId: string | null, hours = 48): DmaTimeseriesPoint[] {
  const filtered = dmaId
    ? dmaTimeseries.filter((p) => p.dmaId === dmaId)
    : dmaTimeseries
  return filtered.slice(-hours)
}

export function getAggregatedTimeseries(hours = 48): DmaTimeseriesPoint[] {
  const slice = dmaTimeseries.slice(-hours * dmaZones.length)
  const byTs = new Map<string, { flow: number[]; pressure: number[]; mnf: number[] }>()
  slice.forEach((p) => {
    const bucket = byTs.get(p.timestamp) ?? { flow: [], pressure: [], mnf: [] }
    bucket.flow.push(p.flowLps)
    bucket.pressure.push(p.pressureBar)
    bucket.mnf.push(p.mnfLps)
    byTs.set(p.timestamp, bucket)
  })
  return [...byTs.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([timestamp, v]) => ({
      timestamp,
      dmaId: "ALL",
      flowLps: v.flow.reduce((s, n) => s + n, 0) / v.flow.length,
      pressureBar: v.pressure.reduce((s, n) => s + n, 0) / v.pressure.length,
      mnfLps: v.mnf.reduce((s, n) => s + n, 0) / v.mnf.length,
      alarmStatus: "NORMAL",
    }))
}

// --- Network KPIs ---

export function getNetworkKpis(): NetworkKpis {
  const totalLossM3d = leakCollection.features.reduce(
    (sum, f) => sum + f.properties.estimated_loss_m3d,
    0
  )
  const nrwValues = dmaZones.map((d) => d.nrwPercent)
  return {
    totalLossM3d: Math.round(totalLossM3d),
    avgNrwPercent: Math.round((nrwValues.reduce((a, b) => a + b, 0) / nrwValues.length) * 10) / 10,
    maxNrwPercent: Math.max(...nrwValues),
    highRiskDmaCount: dmaZones.filter((d) => d.riskLevel === "HIGH").length,
    totalConnections: dmaZones.reduce((s, d) => s + d.connectionCount, 0),
    avgPressureBar:
      Math.round(
        (dmaZones.reduce((s, d) => s + d.avgPressureBar, 0) / dmaZones.length) * 100
      ) / 100,
  }
}

// --- Timeline from leaks ---

export const waterTimeline: TimelineEvent[] = [...leakageAlerts]
  .sort((a, b) => a.detectedTime.localeCompare(b.detectedTime))
  .slice(0, 10)
  .map((alert, i) => ({
    id: `WT-${String(i + 1).padStart(3, "0")}`,
    time: alert.detectedTime,
    title: `${alert.id} 감지`,
    titleEn: `${alert.id} detected`,
    type: alert.riskLevel === "critical" ? ("critical" as const) : ("alert" as const),
    alertId: alert.id,
    isLatest: i === leakageAlerts.length - 1,
  }))

// --- Workflow templates ---

const defaultWorkflow: WorkflowStep[] = [
  { id: "WF-1", label: "경보 접수", labelEn: "Alert Received", status: "completed", time: "—" },
  { id: "WF-2", label: "현장 확인", labelEn: "Field Verification", status: "current", time: "—" },
  { id: "WF-3", label: "배관 차단", labelEn: "Pipe Isolation", status: "pending" },
  { id: "WF-4", label: "복구 완료", labelEn: "Repair Complete", status: "pending" },
]

export const waterWorkflowByAlert: Record<string, WorkflowStep[]> = Object.fromEntries(
  leakageAlerts.map((a) => [a.id, defaultWorkflow])
)

/** @deprecated Use waterWorkflowByAlert[alertId] */
export const waterWorkflow: WorkflowStep[] = defaultWorkflow

export { pipeById, dmaById }
