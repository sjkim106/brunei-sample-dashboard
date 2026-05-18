import type { LeakageAlert, Sensor, PipeLine, RepairTeam } from "@/types/dashboard"
import type { TimelineEvent } from "@/components/dashboard/incident-timeline"
import type { WorkflowStep } from "@/components/dashboard/response-workflow-tracker"
import type { AlertCluster } from "@/components/dashboard/alert-cluster-panel"
import type { InfrastructureItem } from "@/components/dashboard/infrastructure-status-panel"
import {
  leakageAlerts,
  sensors,
  pipeLines,
  repairTeams,
  waterTimeline,
  waterWorkflowByAlert,
  waterAlertClusters,
  waterInfrastructure,
  dmaZones,
} from "@/lib/mock-data"

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const

export type WaterRelatedEntities = {
  alert: LeakageAlert
  pipeline: PipeLine | undefined
  sensors: Sensor[]
  repairTeams: RepairTeam[]
  siblingAlerts: LeakageAlert[]
  timeline: TimelineEvent[]
  workflow: WorkflowStep[]
  cluster: AlertCluster | undefined
  infrastructure: InfrastructureItem[]
}

export function getAlertById(alertId: string): LeakageAlert | undefined {
  return leakageAlerts.find((a) => a.id === alertId)
}

export function getPrimaryAlertForDistrict(district: string): LeakageAlert | undefined {
  const dmaIdsInAdmin = dmaZones
    .filter((d) => d.district === district)
    .map((d) => d.id)
  const inDistrict = leakageAlerts.filter(
    (a) =>
      a.district === district ||
      a.dmaId === district ||
      (a.dmaId != null && dmaIdsInAdmin.includes(a.dmaId))
  )
  if (!inDistrict.length) return undefined
  return [...inDistrict].sort(
    (a, b) => (SEVERITY_ORDER[a.riskLevel] ?? 9) - (SEVERITY_ORDER[b.riskLevel] ?? 9)
  )[0]
}

export function getPrimaryAlertForPipeline(pipelineId: string): LeakageAlert | undefined {
  const onPipe = leakageAlerts.filter((a) => a.pipelineId === pipelineId)
  if (!onPipe.length) return undefined
  return [...onPipe].sort(
    (a, b) => (SEVERITY_ORDER[a.riskLevel] ?? 9) - (SEVERITY_ORDER[b.riskLevel] ?? 9)
  )[0]
}

export function getAlertForRepairTeam(teamId: string): LeakageAlert | undefined {
  const team = repairTeams.find((t) => t.id === teamId)
  if (!team) return undefined
  return getAlertById(team.alertId)
}

export function getSensorsForAlert(alert: LeakageAlert): Sensor[] {
  const onLeakPipe = alert.pipelineId
    ? sensors.filter((s) => s.pipelineId === alert.pipelineId)
    : []
  const inDma = alert.dmaId
    ? sensors.filter((s) => s.dmaId === alert.dmaId)
    : sensors.filter(
        (s) =>
          s.district === alert.district ||
          s.district === alert.districtEn
      )
  const merged = new Map<string, Sensor>()
  ;[...onLeakPipe, ...inDma].forEach((s) => merged.set(s.id, s))
  return [...merged.values()].sort((a, b) => {
    const aOnPipe = a.pipelineId === alert.pipelineId ? 1 : 0
    const bOnPipe = b.pipelineId === alert.pipelineId ? 1 : 0
    if (bOnPipe !== aOnPipe) return bOnPipe - aOnPipe
    return (b.anomalyScore ?? 0) - (a.anomalyScore ?? 0)
  })
}

export function getRelatedForAlert(alert: LeakageAlert): WaterRelatedEntities {
  const pipeline = alert.pipelineId
    ? pipeLines.find((p) => p.id === alert.pipelineId)
    : undefined

  const alertSensors = getSensorsForAlert(alert)
  const teams = repairTeams.filter((t) => t.alertId === alert.id)
  const siblingAlerts = leakageAlerts.filter(
    (a) => a.pipelineId === alert.pipelineId && a.id !== alert.id
  )
  const timeline = waterTimeline
    .filter((e) => !e.alertId || e.alertId === alert.id)
    .slice(-8)
  const workflow = waterWorkflowByAlert[alert.id] ?? waterWorkflowByAlert["LEAK-001"] ?? []
  const cluster = waterAlertClusters.find(
    (c) => c.district === alert.district || c.id === alert.dmaId
  )
  const infrastructure = waterInfrastructure.filter(
    (i) =>
      i.district === alert.district ||
      i.location === alert.district ||
      (alert.dmaId && i.district === alert.district)
  )

  return {
    alert,
    pipeline,
    sensors: alertSensors,
    repairTeams: teams,
    siblingAlerts,
    timeline,
    workflow,
    cluster,
    infrastructure: infrastructure.length > 0 ? infrastructure : waterInfrastructure,
  }
}

export type PressureStats = {
  normalBar: number
  currentBar: number
  dropPercent: number
  sensorCount: number
}

export function getPressureStatsForSensors(
  alertSensors: Sensor[],
  normalBarOverride?: number
): PressureStats {
  if (!alertSensors.length) {
    return { normalBar: normalBarOverride ?? 4.0, currentBar: 0, dropPercent: 0, sensorCount: 0 }
  }
  const currentBar =
    alertSensors.reduce((sum, s) => sum + s.pressure, 0) / alertSensors.length
  const normalBar = normalBarOverride ?? 4.0
  const dropPercent = Math.round(((currentBar - normalBar) / normalBar) * 100)
  return {
    normalBar,
    currentBar: Math.round(currentBar * 10) / 10,
    dropPercent,
    sensorCount: alertSensors.length,
  }
}

export function getClusterForDistrict(district: string): AlertCluster | undefined {
  return waterAlertClusters.find((c) => c.district === district)
}

export type WaterOverview = {
  alerts: LeakageAlert[]
  sensors: Sensor[]
  repairTeams: RepairTeam[]
  pipelines: PipeLine[]
  timeline: TimelineEvent[]
  infrastructure: InfrastructureItem[]
  totalLoss: number
  totalHouseholds: number
  criticalAlertCount: number
  anomalySensorCount: number
}

export function getWaterOverview(): WaterOverview {
  const anomalySensorCount = sensors.filter(
    (s) => s.status === "critical" || s.status === "warning"
  ).length

  return {
    alerts: leakageAlerts,
    sensors: [...sensors].sort((a, b) => (b.anomalyScore ?? 0) - (a.anomalyScore ?? 0)),
    repairTeams,
    pipelines: pipeLines,
    timeline: waterTimeline.slice(-8),
    infrastructure: waterInfrastructure,
    totalLoss: leakageAlerts.reduce((sum, a) => sum + (a.estimatedLoss ?? 0), 0),
    totalHouseholds: leakageAlerts.reduce((sum, a) => sum + (a.affectedHouseholds ?? 0), 0),
    criticalAlertCount: leakageAlerts.filter((a) => a.riskLevel === "critical").length,
    anomalySensorCount,
  }
}
