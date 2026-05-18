"use client"

import { useState } from "react"
import { AppShell } from "./app-shell"
import { DashboardHeader } from "./dashboard-header"
import { SectionCard } from "./section-card"
import { MapPanel } from "./map-panel"
import { WaterMapControls } from "./water-map-controls"
import {
  DEFAULT_WATER_MAP_LAYERS,
  type WaterMapLayers,
} from "@/lib/sample-data/map-layers"
import { SeverityIndicator } from "./severity-indicator"
import { EmergencyStatusBanner } from "./emergency-status-banner"
import { IncidentTimeline } from "./incident-timeline"
import { ScenarioStatusCard } from "./scenario-status-card"
import { InfrastructureStatusPanel } from "./infrastructure-status-panel"
import { ResponseWorkflowTracker } from "./response-workflow-tracker"
import { AlertClusterPanel } from "./alert-cluster-panel"
import { PanelExpandButton } from "./detail-page-components"
import { pickLocalized, useI18n } from "@/lib/i18n"
import { GisMapPanelIcon } from "@/components/icons/dashboard-icons"
import { useWaterOperational } from "@/lib/water-operational-context"
import { getWaterBannerContent } from "@/lib/water-banner-content"
import {
  leakageAlerts,
  sensors,
  pipeLines,
  repairTeams,
  waterAlertClusters,
} from "@/lib/mock-data"
import { getNetworkKpis } from "@/lib/sample-data"
import { PressureAnalysisPanel } from "./pressure-analysis-panel"
import { StatusBadge } from "./status-badge"
import { cn, panelScrollClass } from "@/lib/utils"
import {
  Droplets,
  AlertTriangle,
  Gauge,
  Radio,
  TrendingDown,
} from "lucide-react"

type WaterPanel = "gis" | "alerts" | "pressure" | "repair" | "supply" | "sensors"

interface WaterDashboardProps {
  onBack: () => void
  onOpenDetail: (panel: WaterPanel) => void
}

const GIS_PANEL_HEIGHT = "h-[400px] lg:h-[520px] xl:h-[600px]"

function sensorSeverity(status: string): "critical" | "high" | "medium" | "low" {
  if (status === "critical") return "critical"
  if (status === "warning") return "high"
  if (status === "offline") return "low"
  return "medium"
}

export function WaterDashboard({ onBack, onOpenDetail }: WaterDashboardProps) {
  const { language, t } = useI18n()
  const [waterLayers, setWaterLayers] = useState<WaterMapLayers>(DEFAULT_WATER_MAP_LAYERS)
  const {
    selectedAlertId,
    hasSelection,
    selectedAlert,
    related,
    overview,
    pressureVerdict,
    toggleAlert,
    selectFromCluster,
  } = useWaterOperational()

  const networkKpis = getNetworkKpis()
  const dmaIdForChart = selectedAlert?.dmaId ?? null

  const scopedLoss = hasSelection
    ? (selectedAlert?.estimatedLoss ?? 0)
    : Math.round(networkKpis.totalLossM3d / 24)
  const scopedHouseholds = hasSelection
    ? (selectedAlert?.affectedHouseholds ?? 0)
    : networkKpis.totalConnections
  const scopedCriticalSensors = hasSelection
    ? (related?.sensors.filter((s) => s.status === "critical" || s.status === "warning")
        .length ?? 0)
    : overview.anomalySensorCount

  const displaySensors = hasSelection ? related!.sensors : overview.sensors
  const displayRepairTeams = hasSelection ? related!.repairTeams : overview.repairTeams
  const displayTimeline = hasSelection ? related!.timeline : overview.timeline
  const displayInfrastructure = hasSelection
    ? related!.infrastructure
    : overview.infrastructure

  const waterFocus =
    hasSelection && selectedAlert && related
      ? {
          alertId: selectedAlert.id,
          pipelineId: selectedAlert.pipelineId,
          sensorIds: related.sensors.map((s) => s.id),
          repairTeamIds: related.repairTeams.map((t) => t.id),
          siblingAlertIds: related.siblingAlerts.map((a) => a.id),
        }
      : undefined

  const banner = getWaterBannerContent(language, pressureVerdict, {
    hasSelection,
    selectedAlert: selectedAlert ?? null,
    totalAlerts: overview.alerts.length,
    criticalAlertCount: overview.criticalAlertCount,
  })

  return (
    <AppShell>
      <div className="min-h-screen flex flex-col bg-background">
        <DashboardHeader
          title={language === "ko" ? "수도 누수 통합 관제" : "Water Leakage Command"}
          subtitle="Water Infrastructure Monitoring System"
          lastUpdated="2025-01-10 15:12:34"
          status="warning"
          onBack={onBack}
        />

        <main className="flex-1 p-4 lg:p-6 space-y-4 lg:space-y-6 overflow-auto">
          <EmergencyStatusBanner
            severity={banner.severity}
            title={banner.title}
            message={banner.message}
            timestamp={
              hasSelection && selectedAlert
                ? `${selectedAlert.detectedTime} KST`
                : "2025-01-10 15:12:34 KST"
            }
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
            <ScenarioStatusCard
              helpId="water-kpi-alerts"
              title={
                hasSelection
                  ? language === "ko"
                    ? "선택 경보"
                    : "Selected Alert"
                  : language === "ko"
                    ? "전체 경보"
                    : "All Alerts"
              }
              value={
                hasSelection && selectedAlert
                  ? selectedAlert.id
                  : String(overview.alerts.length)
              }
              subtitle={
                hasSelection && selectedAlert
                  ? selectedAlert.riskLevel
                  : `${overview.criticalAlertCount} ${language === "ko" ? "위험" : "critical"}`
              }
              icon={Droplets}
              status={
                hasSelection && selectedAlert?.riskLevel === "critical"
                  ? "critical"
                  : overview.criticalAlertCount > 0
                    ? "warning"
                    : "normal"
              }
            />
            <ScenarioStatusCard
              helpId="water-kpi-nrw-sensors"
              title={
                hasSelection
                  ? language === "ko"
                    ? "연관 센서"
                    : "Related Sensors"
                  : language === "ko"
                    ? "평균 NRW"
                    : "Avg NRW"
              }
              value={
                hasSelection
                  ? String(scopedCriticalSensors)
                  : `${networkKpis.avgNrwPercent}%`
              }
              subtitle={
                hasSelection
                  ? language === "ko"
                    ? "이상 센서 (압력·유량)"
                    : "anomaly sensors"
                  : `${language === "ko" ? "최대" : "max"} ${networkKpis.maxNrwPercent}%`
              }
              icon={Gauge}
              status={
                hasSelection
                  ? scopedCriticalSensors > 0
                    ? "warning"
                    : "normal"
                  : networkKpis.maxNrwPercent >= 35
                    ? "warning"
                    : "normal"
              }
            />
            <ScenarioStatusCard
              helpId="water-kpi-loss"
              title={language === "ko" ? "추정 손실량" : "Est. Water Loss"}
              value={`${scopedLoss}`}
              subtitle={hasSelection ? "m³/h" : "m³/h (network)"}
              icon={TrendingDown}
              status={
                hasSelection && (selectedAlert?.riskLevel === "critical" || scopedLoss > 50)
                  ? "critical"
                  : "warning"
              }
            />
            <ScenarioStatusCard
              helpId="water-kpi-risk"
              title={
                hasSelection
                  ? language === "ko"
                    ? "영향 연결"
                    : "Affected Connections"
                  : language === "ko"
                    ? "고위험 DMA"
                    : "High-Risk DMAs"
              }
              value={
                hasSelection
                  ? scopedHouseholds.toLocaleString()
                  : String(networkKpis.highRiskDmaCount)
              }
              subtitle={
                hasSelection
                  ? language === "ko"
                    ? "추정 연결수"
                    : "est. connections"
                  : `${networkKpis.totalConnections.toLocaleString()} ${language === "ko" ? "총 연결" : "total conn."}`
              }
              icon={AlertTriangle}
              status={
                hasSelection
                  ? pressureVerdict.level === "anomaly" || pressureVerdict.level === "confirmed"
                    ? "critical"
                    : "warning"
                  : networkKpis.highRiskDmaCount > 0
                    ? "warning"
                    : "normal"
              }
            />
          </div>

          <div className="grid lg:grid-cols-12 gap-4 lg:gap-6">
            <div className="lg:col-span-3 space-y-4">
              <SectionCard
                title={t("water.leakAnalysis")}
                className={cn(
                  pressureVerdict.level === "anomaly" || pressureVerdict.level === "confirmed"
                    ? "border-red-500/30"
                    : pressureVerdict.level === "suspect"
                      ? "border-amber-500/30"
                      : undefined
                )}
                helpId="water-pressure-analysis"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("pressure")} />}
              >
                <PressureAnalysisPanel
                  verdict={pressureVerdict}
                  dmaIdForChart={dmaIdForChart}
                  hasSelection={hasSelection}
                  selectedAlert={selectedAlert}
                  pipeline={related?.pipeline}
                />
              </SectionCard>

              <SectionCard
                title={language === "ko" ? "지역별 알림" : "District Alerts"}
                helpId="water-district-alerts"
              >
                <AlertClusterPanel
                  clusters={waterAlertClusters}
                  title=""
                  maxVisibleItems={3}
                  selectedDistrict={
                    hasSelection && selectedAlert
                      ? selectedAlert.dmaId ?? selectedAlert.district
                      : undefined
                  }
                  onClusterClick={(cluster) =>
                    selectFromCluster(cluster.id, cluster.lat, cluster.lng)
                  }
                />
              </SectionCard>

              <SectionCard
                title={language === "ko" ? "인프라 현황" : "Infrastructure Status"}
                helpId="water-infrastructure"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("supply")} />}
              >
                <InfrastructureStatusPanel
                  title=""
                  items={displayInfrastructure}
                  maxVisibleItems={3}
                />
              </SectionCard>
            </div>

            <div className="lg:col-span-6">
              <SectionCard
                title={language === "ko" ? "배관망 지도" : "Pipeline Map"}
                helpId="water-pipeline-map"
                titleIcon={<GisMapPanelIcon className="text-primary" size={16} />}
                className="h-full"
                headerExtra={
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <Radio className="h-3 w-3 status-pulse" />
                    <span>LIVE</span>
                  </div>
                }
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("gis")} />}
              >
                <div className={cn("relative", GIS_PANEL_HEIGHT)}>
                  <WaterMapControls
                    className="absolute top-2 left-2 z-[500] max-w-[220px]"
                    layers={waterLayers}
                    onLayersChange={setWaterLayers}
                    compact
                  />
                  <MapPanel
                    alerts={leakageAlerts}
                    sensors={sensors}
                    pipelines={pipeLines}
                    repairTeams={repairTeams}
                    mode="water"
                    waterFocus={waterFocus}
                    selectedDmaId={selectedAlert?.dmaId ?? null}
                    waterLayers={waterLayers}
                    className="h-full"
                  />
                </div>
              </SectionCard>
            </div>

            <div className="lg:col-span-3 space-y-4">
              <SectionCard
                title={language === "ko" ? "누수 사건 목록" : "Leakage Alert List"}
                helpId="water-leakage-list"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("alerts")} />}
              >
                <div className={cn("space-y-2 max-h-[232px]", panelScrollClass)}>
                  {leakageAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => toggleAlert(alert.id)}
                      className={cn(
                        "w-full rounded-md border px-3 py-2 text-left transition",
                        alert.id === selectedAlertId
                          ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                          : hasSelection &&
                              related?.siblingAlerts.some((s) => s.id === alert.id)
                            ? "border-amber-500/40 bg-amber-500/5 hover:bg-amber-500/10"
                            : "border-border bg-secondary/20 hover:bg-secondary/40"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-muted-foreground">{alert.id}</span>
                        <SeverityIndicator severity={alert.riskLevel} />
                      </div>
                      <div className="mt-1 text-sm font-medium truncate">
                        {pickLocalized(
                          language,
                          alert.estimatedCause,
                          alert.estimatedCauseEn
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {pickLocalized(language, alert.district, alert.districtEn)}
                        {alert.pipelineId && (
                          <span className="ml-1 font-mono opacity-70">· {alert.pipelineId}</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </SectionCard>

              {hasSelection && related && related.siblingAlerts.length > 0 && (
                <SectionCard
                  title={
                    language === "ko" ? "동일 배관 연관 경보" : "Related Alerts (Same Pipeline)"
                  }
                  helpId="water-related-alerts"
                >
                  <div className="space-y-2">
                    {related.siblingAlerts.map((alert) => (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => toggleAlert(alert.id)}
                        className="w-full text-left p-2 rounded border border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10 text-sm"
                      >
                        <span className="font-mono text-xs">{alert.id}</span>
                        <span className="mx-2">·</span>
                        {pickLocalized(language, alert.estimatedCause, alert.estimatedCauseEn)}
                      </button>
                    ))}
                  </div>
                </SectionCard>
              )}

              <SectionCard
                title={
                  hasSelection
                    ? language === "ko"
                      ? "선택 누수 대응 절차"
                      : "Workflow for Selected Leakage"
                    : language === "ko"
                      ? "대응 절차"
                      : "Response Workflow"
                }
                helpId="water-workflow"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("repair")} />}
              >
                {hasSelection && related ? (
                  <ResponseWorkflowTracker title="" steps={related.workflow} compact />
                ) : (
                  <div className="text-xs text-muted-foreground py-3 px-1">
                    {language === "ko"
                      ? "경보를 선택하면 해당 누수의 대응 절차가 표시됩니다."
                      : "Select an alert to view its response workflow."}
                  </div>
                )}
              </SectionCard>

              <SectionCard
                title={
                  hasSelection
                    ? language === "ko"
                      ? "선택 누수 대응팀 현황"
                      : "Repair Teams for Selected Leakage"
                    : language === "ko"
                      ? "전체 수리팀 현황"
                      : "All Repair Teams"
                }
                helpId="water-repair-teams"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("repair")} />}
              >
                <div className="space-y-2">
                  {displayRepairTeams.length > 0 ? (
                    displayRepairTeams.map((team) => (
                      <div
                        key={team.id}
                        className="flex items-center justify-between p-2 bg-secondary/30 rounded"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {pickLocalized(language, team.team, team.teamEn)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {team.alertId} · {pickLocalized(language, team.eta, team.etaEn)}
                          </div>
                        </div>
                        <StatusBadge status={team.status} />
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-muted-foreground py-2">
                      {language === "ko"
                        ? "배정된 수리팀이 없습니다."
                        : "No repair team assigned."}
                    </div>
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title={
                  hasSelection
                    ? language === "ko"
                      ? "선택 누수 연관 센서"
                      : "Sensors Related to Selected Leakage"
                    : language === "ko"
                      ? "전체 센서 현황"
                      : "All Sensors"
                }
                helpId="water-sensors"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("sensors")} />}
              >
                <div className={cn("space-y-2 max-h-[232px]", panelScrollClass)}>
                  {displaySensors.length > 0 ? (
                    displaySensors.map((sensor) => (
                      <div
                        key={sensor.id}
                        className="flex items-center justify-between p-2 bg-secondary/30 rounded"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {sensor.sensorId}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {sensor.pressure.toFixed(1)} bar / {sensor.flowRate} L/m
                            {sensor.anomalyScore != null && (
                              <span className="ml-1 text-amber-400">
                                · {sensor.anomalyScore}
                              </span>
                            )}
                          </div>
                        </div>
                        <SeverityIndicator severity={sensorSeverity(sensor.status)} />
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-muted-foreground py-2">
                      {language === "ko"
                        ? "센서 데이터가 없습니다."
                        : "No sensor data."}
                    </div>
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title={
                  hasSelection
                    ? language === "ko"
                      ? "선택 누수 상황 타임라인"
                      : "Timeline for Selected Leakage"
                    : language === "ko"
                      ? "전체 상황 타임라인"
                      : "Network Timeline"
                }
                helpId="water-timeline"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("alerts")} />}
              >
                <IncidentTimeline events={displayTimeline} maxItems={6} />
              </SectionCard>
            </div>
          </div>
        </main>
      </div>
    </AppShell>
  )
}
