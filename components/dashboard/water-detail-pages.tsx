"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import {
  Droplets, Activity, Wrench, AlertTriangle, CheckCircle2,
  Radio, Navigation, ArrowRight, Battery, Wifi, WifiOff,
  MapPin, Clock, Users, TrendingDown, Zap
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DetailPageLayout,
  DetailKpiCard,
  DetailDataTable,
  DetailTimeline,
  DetailInsightPanel,
  RelatedActionsPanel,
} from "./detail-page-components"
import { SeverityIndicator } from "./severity-indicator"
import { StatusBadge } from "./status-badge"
import {
  leakageAlerts,
  sensors,
  repairTeams,
  waterTimeline,
  waterWorkflow,
  pipeLines,
  dmaZones,
  waterAlertClusters,
  districtEnMap,
} from "@/lib/mock-data"
import { PressureAnalysisPanel } from "./pressure-analysis-panel"
import { useWaterOperational } from "@/lib/water-operational-context"
import { WaterMapControls } from "./water-map-controls"
import {
  DEFAULT_WATER_MAP_LAYERS,
  type WaterMapLayers,
} from "@/lib/sample-data/map-layers"
import type { LeakageAlert, Sensor, RepairTeam } from "@/types/dashboard"
import { formatHouseholds, pickLocalized, useI18n } from "@/lib/i18n"

const MapPanel = dynamic(() => import("./map-panel").then(m => ({ default: m.MapPanel })), { ssr: false })

type WaterDetailPage = "gis" | "alerts" | "pressure" | "repair" | "supply" | "sensors"

interface WaterDetailPagesProps {
  page: WaterDetailPage
  onBack: () => void
  onBackToDashboard: () => void
}

// ======== 1. WATER GIS MAP DETAIL ========
function WaterGISDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()
  const [waterLayers, setWaterLayers] = useState<WaterMapLayers>(DEFAULT_WATER_MAP_LAYERS)
  const {
    hasSelection,
    selectedAlert,
    related,
    selectFromCluster,
  } = useWaterOperational()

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

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "수도 누수 관제" : "Water Monitoring", onClick: onBack },
        { label: language === "ko" ? "수도 GIS 지도 상세" : "Water GIS Map Detail" },
      ]}
      title={language === "ko" ? "GISOperationalWorkspace: 수도 인프라 GIS 통합 지도" : "GISOperationalWorkspace: Water Infrastructure GIS Map"}
      subtitle={language === "ko" ? "SituationSummaryGroup과 연결된 누수/배관/센서/수리팀 맥락" : "Leakage, pipes, sensors, and repair context linked from SituationSummaryGroup"}
      onBack={onBack}
    >
      <div className="flex gap-4 h-[calc(100vh-220px)] min-h-[600px]">
        <div className="flex-1 rounded-lg border border-border overflow-hidden relative min-h-[500px]">
          <WaterMapControls
            className="absolute top-3 left-3 z-[500] max-w-[240px]"
            layers={waterLayers}
            onLayersChange={setWaterLayers}
          />
          <MapPanel
            mode="water"
            alerts={leakageAlerts}
            sensors={sensors}
            pipelines={pipeLines}
            repairTeams={repairTeams}
            waterFocus={waterFocus}
            selectedDmaId={selectedAlert?.dmaId ?? null}
            waterLayers={waterLayers}
            className="h-full min-h-[500px]"
          />
        </div>

        <div className="w-72 flex flex-col gap-3 overflow-y-auto shrink-0">
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-sm font-medium mb-3">
              {language === "ko" ? "DMA 배관 구간" : "DMA Pipe Segments"}
            </h4>
            <div className="space-y-2">
              {dmaZones.map((dma) => {
                const alertCount = leakageAlerts.filter((a) => a.dmaId === dma.id).length
                const pipeCount = pipeLines.filter((p) => p.dmaId === dma.id).length
                const riskPipes = pipeLines.filter(
                  (p) => p.dmaId === dma.id && p.status !== "normal"
                ).length
                return (
                  <button
                    key={dma.id}
                    type="button"
                    onClick={() => selectFromCluster(dma.id, dma.centroid[0], dma.centroid[1])}
                    className={cn(
                      "w-full flex items-center justify-between py-1.5 border-b border-border/50 last:border-0 text-left transition-colors rounded px-1",
                      selectedAlert?.dmaId === dma.id && "bg-primary/10"
                    )}
                  >
                    <div>
                      <p className="text-xs font-medium">{dma.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {pipeCount} {language === "ko" ? "배관" : "pipes"}
                        {riskPipes > 0
                          ? ` · ${riskPipes} ${language === "ko" ? "이상" : "risk"}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex gap-2 text-xs shrink-0">
                      <span className="text-amber-400 font-mono">{alertCount}</span>
                      <span className="text-muted-foreground">{language === "ko" ? "경보" : "alerts"}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-sm font-medium mb-3">{language === "ko" ? "경보 클러스터" : "Alert Clusters"}</h4>
            <div className="space-y-2">
              {waterAlertClusters.map((cluster) => (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => selectFromCluster(cluster.id, cluster.lat, cluster.lng)}
                  className="w-full text-left py-1.5 border-b border-border/50 last:border-0 rounded px-1 hover:bg-secondary/30"
                >
                  <p className="text-xs font-medium">{cluster.district}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {cluster.alertCount} {language === "ko" ? "건" : "alerts"} · NRW {cluster.nrwPercent}%
                  </p>
                </button>
              ))}
            </div>
          </div>

          <RelatedActionsPanel
            title={language === "ko" ? "운영 조치" : "Operational Actions"}
            actions={[
              { label: language === "ko" ? "수리팀 배정" : "Assign Repair Team", icon: <Wrench className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "밸브 차단" : "Isolate Valve", icon: <Zap className="h-3.5 w-3.5" />, variant: "destructive" },
              { label: language === "ko" ? "우회 급수 시작" : "Start Rerouting", icon: <ArrowRight className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "정비 티켓 생성" : "Create Maintenance Ticket", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
            ]}
          />

          <div className="rounded-lg border border-border bg-card/60 p-4 flex-1">
            <h4 className="text-sm font-medium mb-3">{language === "ko" ? "위험 배관 현황" : "Critical Pipes"}</h4>
            <div className="space-y-2">
              {pipeLines.map(pipe => (
                <div key={pipe.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{pipe.name}</p>
                    <p className="text-[10px] text-muted-foreground">{language === "ko" ? `직경 ${pipe.diameter}mm · ${pipe.age}년` : `Ø${pipe.diameter}mm · Age ${pipe.age}y`}</p>
                  </div>
                  <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0", {
                    "bg-destructive/20 text-destructive": pipe.status === "critical",
                    "bg-amber-500/20 text-amber-400": pipe.status === "warning",
                    "bg-emerald-500/20 text-emerald-400": pipe.status === "normal",
                  })}>
                    {pipe.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <h4 className="text-sm font-medium mb-3">{language === "ko" ? "전체 누수 경보 목록" : "All Leakage Alerts"}</h4>
        <DetailDataTable
          columns={[
            { key: "id", header: "ID", width: "100px", render: (a: LeakageAlert) => <span className="font-mono text-xs">{a.id}</span> },
            { key: "riskLevel", header: language === "ko" ? "위험도" : "Risk", width: "80px", render: (a: LeakageAlert) => <SeverityIndicator severity={a.riskLevel} /> },
            { key: "type", header: language === "ko" ? "유형" : "Type", width: "120px" },
            { key: "district", header: language === "ko" ? "지역" : "District", width: "110px", render: (a: LeakageAlert) => <span className="text-xs">{pickLocalized(language, a.district, a.districtEn)}</span> },
            { key: "detectedTime", header: language === "ko" ? "감지 시간" : "Detected", width: "80px" },
            { key: "estimatedCause", header: language === "ko" ? "추정 원인" : "Est. Cause", render: (a: LeakageAlert) => <span className="text-xs">{language === "ko" ? a.estimatedCause : a.estimatedCauseEn || a.estimatedCause}</span> },
            { key: "status", header: language === "ko" ? "상태" : "Status", width: "110px", render: (a: LeakageAlert) => <StatusBadge status={a.status} /> },
          ]}
          data={leakageAlerts}
          getKey={(a) => a.id}
        />
      </div>
    </DetailPageLayout>
  )
}

// ======== 2. LEAKAGE ALERTS DETAIL ========
function LeakageAlertsDetail({ onBack }: { onBack: () => void }) {
  const { language, t } = useI18n()
  const [selected, setSelected] = useState<LeakageAlert>(leakageAlerts[0])

  const workflowStages = [
    language === "ko" ? "감지" : "Detected",
    language === "ko" ? "연관 분석" : "Correlated",
    language === "ko" ? "확인" : "Verified",
    language === "ko" ? "수리 배정" : "Assigned",
    language === "ko" ? "차단" : "Isolated",
    language === "ko" ? "완료" : "Resolved",
  ]
  const stageIndex: Record<string, number> = {
    active: 1, pending: 0, responding: 3, dispatched: 3, "on-scene": 4, resolved: 5
  }

  const relatedSensors = sensors.filter(s => s.district === selected.district || s.district.includes(selected.district.slice(0, 2)))

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "수도 누수 관제" : "Water Monitoring", onClick: onBack },
        { label: language === "ko" ? "누수 경보 상세" : "Leakage Alerts Detail" },
      ]}
      title={language === "ko" ? "ImpactResponseGroup: 누수 경보 분류 및 조사" : "ImpactResponseGroup: Leakage Alert Triage & Investigation"}
      subtitle={language === "ko" ? "AI 이상탐지 분석, 연관 센서, 수리 배정 현황" : "AI anomaly analysis, correlated sensors, and repair assignment"}
      onBack={onBack}
    >
      <div className="grid grid-cols-12 gap-4">
        {/* Alert queue */}
        <div className="col-span-3 space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
            {language === "ko" ? "경보 대기열" : "Alert Queue"}
          </h4>
          {(["critical", "high", "medium", "low"] as const).map(risk => {
            const riskAlerts = leakageAlerts.filter(a => a.riskLevel === risk)
            if (!riskAlerts.length) return null
            return (
              <div key={risk}>
                <div className="text-[10px] font-medium text-muted-foreground mb-1 uppercase">{risk}</div>
                {riskAlerts.map(alert => (
                  <div
                    key={alert.id}
                    onClick={() => setSelected(alert)}
                    className={cn(
                      "p-3 rounded-lg border cursor-pointer transition-colors mb-1",
                      selected.id === alert.id ? "border-primary bg-primary/10" : "border-border bg-card/40 hover:bg-card/60"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-mono text-muted-foreground">{alert.id}</span>
                      <SeverityIndicator severity={alert.riskLevel} />
                    </div>
                    <p className="text-xs font-medium truncate">{language === "ko" ? alert.estimatedCause : alert.estimatedCauseEn || alert.estimatedCause}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {pickLocalized(language, alert.district, alert.districtEn)} · {alert.detectedTime}
                    </p>
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        {/* Detail center */}
        <div className="col-span-6 space-y-4">
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-muted-foreground">{selected.id}</span>
                  <SeverityIndicator severity={selected.riskLevel} />
                </div>
                <h3 className="text-sm font-semibold">{language === "ko" ? selected.estimatedCause : selected.estimatedCauseEn || selected.estimatedCause}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {pickLocalized(language, selected.district, selected.districtEn)} · {selected.detectedTime}
                </p>
              </div>
              <StatusBadge status={selected.status} />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3">
              <div className="bg-card rounded p-2">
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? "추정 손실" : "Est. Loss"}</p>
                <p className="text-sm font-mono font-medium">{selected.estimatedLoss ?? 0} L/min</p>
              </div>
              <div className="bg-card rounded p-2">
                <p className="text-[10px] text-muted-foreground">{t("water.affectedHouseholds")}</p>
                <p className="text-sm font-medium">{formatHouseholds(language, selected.affectedHouseholds)}</p>
              </div>
              <div className="bg-card rounded p-2">
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? "배관 ID" : "Pipeline"}</p>
                <p className="text-xs font-mono font-medium">{selected.pipelineId ?? "-"}</p>
              </div>
            </div>
          </div>

          {/* Workflow */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "누수 처리 단계" : "Leakage Workflow"}</h4>
            <div className="flex items-center gap-0.5">
              {workflowStages.map((stage, i) => {
                const current = stageIndex[selected.status] ?? 0
                const isDone = i < current
                const isCurrent = i === current
                return (
                  <div key={stage} className="flex items-center flex-1">
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div className={cn("h-5 w-5 rounded-full flex items-center justify-center text-[9px] font-bold border-2", {
                        "bg-primary border-primary text-primary-foreground": isCurrent,
                        "bg-emerald-500 border-emerald-500 text-white": isDone,
                        "bg-card border-border text-muted-foreground": !isDone && !isCurrent,
                      })}>
                        {isDone ? "✓" : i + 1}
                      </div>
                      <span className="text-[9px] text-muted-foreground text-center leading-tight">{stage}</span>
                    </div>
                    {i < workflowStages.length - 1 && (
                      <div className={cn("h-px flex-1 mb-4", isDone ? "bg-emerald-500" : "bg-border")} />
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* AI Insight */}
          <DetailInsightPanel
            title={language === "ko" ? "AI 이상탐지 분석" : "AI Anomaly Analysis"}
            summary={language === "ko"
              ? `${selected.district} 구역의 압력 패턴과 유량 변화 분석 결과 주배관 파열 가능성 높음. 인근 센서 ${relatedSensors.length}개의 연관 이상 수치 확인됨.`
              : `Pressure pattern and flow rate analysis in ${pickLocalized(language, selected.district, selected.districtEn)} indicates high probability of main pipe rupture. ${relatedSensors.length} correlated sensor anomalies detected.`}
            insights={[
              { label: language === "ko" ? "이상 점수" : "Anomaly Score", value: `${sensors.find(s => s.district === selected.district)?.anomalyScore ?? 0}/100`, variant: "critical" },
              { label: language === "ko" ? "연관 센서 수" : "Correlated Sensors", value: `${relatedSensors.length}개` },
              { label: language === "ko" ? "예상 파열 위험" : "Burst Risk", value: selected.riskLevel === "critical" ? "78%" : "42%", variant: selected.riskLevel === "critical" ? "critical" : "warning" },
            ]}
          />

          {/* Correlated sensors */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "연관 센서 현황" : "Correlated Sensors"}</h4>
            <div className="space-y-2">
              {relatedSensors.slice(0, 3).map(s => (
                <div key={s.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                  <div>
                    <p className="text-xs font-medium">{s.sensorId}</p>
                    <p className="text-[10px] text-muted-foreground">{s.district} · {s.lastReading}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-mono">{s.pressure} bar</p>
                    <span className={cn("text-[10px]", { "text-destructive": s.status === "critical", "text-amber-400": s.status === "warning", "text-emerald-400": s.status === "normal" })}>
                      {s.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right panel */}
        <div className="col-span-3 space-y-4">
          <RelatedActionsPanel
            actions={[
              { label: language === "ko" ? "수리팀 배정" : "Assign Repair Team", icon: <Wrench className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "밸브 차단" : "Isolate Valve", icon: <Zap className="h-3.5 w-3.5" />, variant: "destructive" },
              { label: language === "ko" ? "우회 급수" : "Reroute Supply", icon: <ArrowRight className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "현장 확인 요청" : "Request Field Check", icon: <MapPin className="h-3.5 w-3.5" /> },
            ]}
          />

          {/* Checklist */}
          <DetailInsightPanel
            title={language === "ko" ? "정비 체크리스트" : "Maintenance Checklist"}
            insights={[
              { label: language === "ko" ? "누수 지점 확인" : "Verify Leak Location", value: selected.status === "responding" ? (language === "ko" ? "완료" : "Done") : (language === "ko" ? "대기" : "Pending"), variant: selected.status === "responding" ? "normal" : "warning" },
              { label: language === "ko" ? "밸브 차단 준비" : "Valve Isolation Ready", value: language === "ko" ? "대기" : "Pending", variant: "warning" },
              { label: language === "ko" ? "우회 경로 확보" : "Bypass Route Secured", value: language === "ko" ? "완료" : "Done", variant: "normal" },
              { label: language === "ko" ? "주민 통보" : "Resident Notification", value: language === "ko" ? "진행중" : "In Progress", variant: "warning" },
            ]}
          />
        </div>
      </div>

      <div className="mt-6">
        <h4 className="text-sm font-medium mb-3">{language === "ko" ? "전체 누수 경보 테이블" : "All Leakage Alert Table"}</h4>
        <DetailDataTable
          columns={[
            { key: "id", header: "ID", width: "100px", render: (a: LeakageAlert) => <span className="font-mono text-xs">{a.id}</span> },
            { key: "district", header: language === "ko" ? "지역" : "District", width: "110px", render: (a: LeakageAlert) => <span className="text-xs">{pickLocalized(language, a.district, a.districtEn)}</span> },
            { key: "riskLevel", header: language === "ko" ? "위험도" : "Risk", width: "80px", render: (a: LeakageAlert) => <SeverityIndicator severity={a.riskLevel} /> },
            { key: "detectedTime", header: language === "ko" ? "감지 시간" : "Detected", width: "80px" },
            { key: "estimatedCause", header: language === "ko" ? "추정 원인" : "Est. Cause", render: (a: LeakageAlert) => <span className="text-xs">{language === "ko" ? a.estimatedCause : a.estimatedCauseEn || a.estimatedCause}</span> },
            {
              key: "affectedHouseholds",
              header: t("water.affectedHouseholds"),
              width: "80px",
              render: (a: LeakageAlert) => (
                <span className="text-xs">{formatHouseholds(language, a.affectedHouseholds)}</span>
              ),
            },
            { key: "status", header: language === "ko" ? "상태" : "Status", width: "110px", render: (a: LeakageAlert) => <StatusBadge status={a.status} /> },
          ]}
          data={leakageAlerts}
          selectedId={selected.id}
          onSelect={setSelected}
          getKey={(a) => a.id}
        />
      </div>
    </DetailPageLayout>
  )
}

// ======== 3. PRESSURE ANOMALY DETAIL ========
function PressureAnomalyDetail({ onBack }: { onBack: () => void }) {
  const { language, t } = useI18n()
  const [selected, setSelected] = useState<Sensor>(sensors[0])
  const {
    pressureVerdict,
    hasSelection,
    selectedAlert,
    related,
  } = useWaterOperational()

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "수도 누수 관제" : "Water Monitoring", onClick: onBack },
        { label: t("water.leakAnalysisDetail") },
      ]}
      title={t("water.leakAnalysis")}
      subtitle={t("water.leakAnalysisSubtitle")}
      onBack={onBack}
    >
      <div className="mb-6 rounded-lg border border-border bg-card/60 p-4">
        <PressureAnalysisPanel
          verdict={pressureVerdict}
          dmaIdForChart={selectedAlert?.dmaId ?? selected.dmaId ?? null}
          hasSelection={hasSelection}
          selectedAlert={selectedAlert}
          pipeline={related?.pipeline}
        />
      </div>

      <div className="grid grid-cols-4 gap-3 mb-6">
        <DetailKpiCard label={language === "ko" ? "판정" : "Verdict"} value={pressureVerdict.level.toUpperCase()} highlight />
        <DetailKpiCard label={language === "ko" ? "신뢰도" : "Confidence"} value={`${pressureVerdict.confidence}%`} />
        <DetailKpiCard label={language === "ko" ? "Baseline" : "Baseline"} value={`${pressureVerdict.baselineBar} bar`} />
        <DetailKpiCard
          label={language === "ko" ? "압력 하락" : "Drop"}
          value={`-${pressureVerdict.dropPercent}%`}
          trend={pressureVerdict.dropPercent > 0 ? "down" : undefined}
        />
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-8 space-y-4">
                    {/* Pressure matrix */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-sm font-medium mb-3">{language === "ko" ? "구역별 압력 매트릭스" : "District Pressure Matrix"}</h4>
            <div className="grid grid-cols-4 gap-2">
              {sensors.map(s => {
                const pctAnom = s.anomalyScore ?? 0
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelected(s)}
                    className={cn(
                      "p-3 rounded-lg border cursor-pointer transition-all",
                      selected.id === s.id ? "border-primary bg-primary/10" : "border-border bg-card/40 hover:bg-card/60",
                      s.status === "critical" && "border-destructive/40",
                      s.status === "warning" && "border-amber-500/40",
                    )}
                  >
                    <p className="text-[10px] font-mono text-muted-foreground">{s.sensorId}</p>
                    <p className="text-base font-bold font-mono mt-1">{s.pressure}</p>
                    <p className="text-[10px] text-muted-foreground">bar</p>
                    <div className="mt-2 h-1 rounded-full bg-border overflow-hidden">
                      <div
                        className={cn("h-full rounded-full", pctAnom > 70 ? "bg-destructive" : pctAnom > 40 ? "bg-amber-500" : "bg-emerald-500")}
                        style={{ width: `${pctAnom}%` }}
                      />
                    </div>
                    <p className="text-[9px] text-muted-foreground mt-0.5">Anom: {pctAnom}</p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Sensor table */}
          <DetailDataTable
            columns={[
              { key: "sensorId", header: language === "ko" ? "센서 ID" : "Sensor ID", width: "100px", render: (s: Sensor) => <span className="font-mono text-xs">{s.sensorId}</span> },
              { key: "district", header: language === "ko" ? "지역" : "District", width: "110px" },
              { key: "pressure", header: language === "ko" ? "압력 (bar)" : "Pressure (bar)", width: "100px", render: (s: Sensor) => <span className="font-mono text-xs">{s.pressure}</span> },
              { key: "flowRate", header: language === "ko" ? "유량 (L/min)" : "Flow (L/min)", width: "100px", render: (s: Sensor) => <span className="font-mono text-xs">{s.flowRate}</span> },
              { key: "anomalyScore", header: language === "ko" ? "이상점수" : "Anomaly", width: "80px", render: (s: Sensor) => (
                <span className={cn("text-xs font-mono", { "text-destructive": (s.anomalyScore ?? 0) > 70, "text-amber-400": (s.anomalyScore ?? 0) > 40 && (s.anomalyScore ?? 0) <= 70, "text-emerald-400": (s.anomalyScore ?? 0) <= 40 })}>
                  {s.anomalyScore ?? 0}
                </span>
              )},
              { key: "battery", header: language === "ko" ? "배터리" : "Battery", width: "70px", render: (s: Sensor) => <span className="text-xs">{s.battery}%</span> },
              { key: "status", header: language === "ko" ? "상태" : "Status", width: "90px", render: (s: Sensor) => (
                <span className={cn("text-xs font-medium", { "text-destructive": s.status === "critical", "text-amber-400": s.status === "warning", "text-emerald-400": s.status === "normal", "text-muted-foreground": s.status === "offline" })}>
                  {s.status}
                </span>
              )},
            ]}
            data={sensors}
            selectedId={selected.id}
            onSelect={setSelected}
            getKey={(s) => s.id}
          />
        </div>

        <div className="col-span-4 space-y-4">
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-sm font-medium mb-3">{language === "ko" ? "선택 센서 상세" : "Selected Sensor"}</h4>
            <p className="text-lg font-bold font-mono">{selected.sensorId}</p>
            <p className="text-xs text-muted-foreground">
              {pickLocalized(language, selected.district, districtEnMap[selected.district])}
            </p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {[
                { label: language === "ko" ? "압력" : "Pressure", value: `${selected.pressure} bar` },
                { label: language === "ko" ? "유량" : "Flow", value: `${selected.flowRate} L/min` },
                { label: language === "ko" ? "배터리" : "Battery", value: `${selected.battery}%` },
                { label: language === "ko" ? "마지막 신호" : "Last Signal", value: selected.lastReading ?? "-" },
              ].map((item, i) => (
                <div key={i} className="bg-card rounded p-2">
                  <p className="text-[10px] text-muted-foreground">{item.label}</p>
                  <p className="text-sm font-medium">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <DetailInsightPanel
            title={language === "ko" ? "AI 해석 요약" : "AI Interpretation"}
            summary={language === "ko"
              ? `${selected.sensorId} 센서의 압력 편차가 기준치 대비 ${selected.anomalyScore ?? 0}% 초과. 연관 배관 즉시 점검 권고.`
              : `Sensor ${selected.sensorId} pressure deviation is ${selected.anomalyScore ?? 0}% above threshold. Immediate pipe inspection recommended.`}
            insights={[
              { label: language === "ko" ? "편차율" : "Deviation", value: `${selected.anomalyScore ?? 0}%`, variant: (selected.anomalyScore ?? 0) > 70 ? "critical" : "warning" },
              { label: language === "ko" ? "임계치 위반" : "Threshold Breach", value: (selected.anomalyScore ?? 0) > 60 ? (language === "ko" ? "예" : "Yes") : (language === "ko" ? "아니오" : "No"), variant: (selected.anomalyScore ?? 0) > 60 ? "critical" : "normal" },
            ]}
          />

          <RelatedActionsPanel
            actions={[
              { label: language === "ko" ? "현장 점검 요청" : "Request Field Inspection", icon: <MapPin className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "임계치 재설정" : "Recalibrate Threshold", icon: <Activity className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>
      </div>
    </DetailPageLayout>
  )
}

// ======== 4. REPAIR WORKFLOW DETAIL ========
function RepairWorkflowDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()
  const [selected, setSelected] = useState<RepairTeam>(repairTeams[0])

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "수도 누수 관제" : "Water Monitoring", onClick: onBack },
        { label: language === "ko" ? "수리 작업 관제" : "Repair Workflow" },
      ]}
      title={language === "ko" ? "ImpactResponseGroup: 수리팀 배치 및 작업 진행 관제" : "ImpactResponseGroup: Repair Team Dispatch & Progress"}
      subtitle={language === "ko" ? "작업 배정, 진행률, 자재 및 예상 복구 시간" : "Job assignment, progress, materials, and estimated restoration time"}
      onBack={onBack}
    >
      <div className="grid grid-cols-4 gap-3 mb-6">
        <DetailKpiCard label={language === "ko" ? "출동 팀" : "Deployed Teams"} value={repairTeams.length} icon={<Wrench className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "현장 작업중" : "On Scene"} value={repairTeams.filter(t => t.status === "on-scene").length} />
        <DetailKpiCard label={language === "ko" ? "평균 진행률" : "Avg Progress"} value={`${Math.round(repairTeams.reduce((s, t) => s + (t.progress ?? 0), 0) / repairTeams.length)}%`} />
        <DetailKpiCard label={language === "ko" ? "예상 복구" : "Est. Restoration"} value="4h 30m" trend="down" trendValue="-30m" />
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Job board */}
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
            {language === "ko" ? "수리 작업 보드" : "Repair Job Board"}
          </h4>
          {repairTeams.map((team, idx) => (
            <div
              key={team.id}
              onClick={() => setSelected(team)}
              className={cn(
                "p-3 rounded-lg border cursor-pointer transition-colors",
                selected.id === team.id ? "border-primary bg-primary/10" : "border-border bg-card/40 hover:bg-card/60"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium">{pickLocalized(language, team.team, team.teamEn)}</span>
                <StatusBadge status={team.status} />
              </div>
              <p className="text-[10px] text-muted-foreground mb-2">
                {pickLocalized(language, team.location, team.locationEn)} · {team.alertId}
              </p>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-border overflow-hidden">
                  <div
                    className={cn("h-full rounded-full transition-all", (team.progress ?? 0) > 60 ? "bg-emerald-500" : (team.progress ?? 0) > 30 ? "bg-amber-500" : "bg-primary")}
                    style={{ width: `${team.progress ?? 0}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">{team.progress ?? 0}%</span>
              </div>
            </div>
          ))}
        </div>

        {/* Team detail */}
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold">{pickLocalized(language, selected.team, selected.teamEn)}</h3>
                <p className="text-xs text-muted-foreground">
                  {selected.id} · {language === "ko" ? "작업" : "Work order"}: {selected.alertId}
                </p>
              </div>
              <StatusBadge status={selected.status} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  label: language === "ko" ? "위치" : "Location",
                  value: pickLocalized(language, selected.location, selected.locationEn),
                },
                { label: "ETA", value: pickLocalized(language, selected.eta, selected.etaEn) },
                { label: language === "ko" ? "진행률" : "Progress", value: `${selected.progress ?? 0}%` },
                { label: language === "ko" ? "작업 경보" : "Alert ID", value: selected.alertId },
              ].map((item, i) => (
                <div key={i} className="bg-card rounded p-2">
                  <p className="text-[10px] text-muted-foreground">{item.label}</p>
                  <p className="text-xs font-medium">{item.value}</p>
                </div>
              ))}
            </div>
            {/* Progress bar */}
            <div className="mt-3">
              <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                <span>{language === "ko" ? "수리 진행률" : "Repair Progress"}</span>
                <span>{selected.progress ?? 0}%</span>
              </div>
              <div className="h-2 rounded-full bg-border overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${selected.progress ?? 0}%` }}
                />
              </div>
            </div>
          </div>

          <DetailInsightPanel
            title={language === "ko" ? "자재 및 장비" : "Materials & Equipment"}
            insights={[
              { label: language === "ko" ? "배관 수리 키트" : "Pipe Repair Kit", value: language === "ko" ? "준비완료" : "Ready", variant: "normal" },
              { label: language === "ko" ? "차단 밸브" : "Isolation Valve", value: language === "ko" ? "이동중" : "In Transit", variant: "warning" },
              { label: language === "ko" ? "굴착 장비" : "Excavation Equipment", value: language === "ko" ? "현장도착" : "On Site", variant: "normal" },
              { label: language === "ko" ? "예상 복구 시간" : "Est. Restoration", value: "4h 30m" },
            ]}
          />

          {/* Water timeline */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "수리 워크플로우" : "Repair Workflow"}</h4>
            <div className="space-y-2">
              {waterWorkflow.map(step => (
                <div key={step.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={cn("h-2 w-2 rounded-full shrink-0", { "bg-emerald-500": step.status === "completed", "bg-primary animate-pulse": step.status === "current", "bg-border": step.status === "pending" })} />
                    <span className="text-xs truncate">{pickLocalized(language, step.label, step.labelEn)}</span>
                  </div>
                  {step.time && <span className="text-[10px] font-mono text-muted-foreground shrink-0">{step.time}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <RelatedActionsPanel
            actions={[
              { label: language === "ko" ? "팀 재배치" : "Reassign Team", icon: <ArrowRight className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "밸브 차단 실행" : "Execute Isolation", icon: <Zap className="h-3.5 w-3.5" />, variant: "destructive" },
              { label: language === "ko" ? "통신 연결" : "Open Comms", icon: <Radio className="h-3.5 w-3.5" /> },
            ]}
          />

          {/* Comm log */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "통신 로그" : "Communication Log"}</h4>
            <div className="space-y-2">
              {[
                {
                  time: "10:30",
                  msgKo: "A팀: 누수 지점 육안 확인 완료",
                  msgEn: "Team A: Leak point visually confirmed",
                },
                {
                  time: "10:15",
                  msgKo: "관제센터: 밸브 V-03 차단 준비",
                  msgEn: "Control center: Valve V-03 isolation prepared",
                },
                {
                  time: "10:00",
                  msgKo: "A팀: 현장 도착, 지하 2m 배관 확인",
                  msgEn: "Team A: On scene, pipe at 2 m depth inspected",
                },
                {
                  time: "09:45",
                  msgKo: "B팀: 우회 급수 경로 확보 완료",
                  msgEn: "Team B: Bypass supply route secured",
                },
              ].map((log, i) => (
                <div key={i} className="flex gap-2 text-xs">
                  <span className="font-mono text-muted-foreground shrink-0">{log.time}</span>
                  <span className="text-foreground/80">
                    {language === "ko" ? log.msgKo : log.msgEn}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h4 className="text-sm font-medium mb-3">{language === "ko" ? "전체 수리팀 현황" : "Full Repair Team Table"}</h4>
        <DetailDataTable
          columns={[
            { key: "id", header: language === "ko" ? "작업번호" : "Work Order", width: "90px", render: (t: RepairTeam) => <span className="font-mono text-xs">{t.id}</span> },
            { key: "team", header: language === "ko" ? "팀" : "Team", render: (t: RepairTeam) => <span className="text-xs">{pickLocalized(language, t.team, t.teamEn)}</span> },
            {
              key: "location",
              header: language === "ko" ? "지역" : "District",
              width: "100px",
              render: (t: RepairTeam) => (
                <span className="text-xs">{pickLocalized(language, t.location, t.locationEn)}</span>
              ),
            },
            {
              key: "eta",
              header: "ETA",
              width: "90px",
              render: (t: RepairTeam) => (
                <span className="text-xs">{pickLocalized(language, t.eta, t.etaEn)}</span>
              ),
            },
            { key: "progress", header: language === "ko" ? "진행률" : "Progress", width: "80px", render: (t: RepairTeam) => <span className="font-mono text-xs">{t.progress ?? 0}%</span> },
            { key: "alertId", header: language === "ko" ? "배정 경보" : "Alert", width: "100px" },
            { key: "status", header: language === "ko" ? "상태" : "Status", width: "110px", render: (t: RepairTeam) => <StatusBadge status={t.status} /> },
          ]}
          data={repairTeams}
          selectedId={selected.id}
          onSelect={setSelected}
          getKey={(t) => t.id}
        />
      </div>
    </DetailPageLayout>
  )
}

// ======== 5. WATER SUPPLY IMPACT DETAIL ========
function WaterSupplyImpactDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()

  const districtImpact = [
    { district: "키앙게", impactLevel: "critical" as const, households: 1200, rerouting: "active", valve: "isolated", recovery: "4h 30m" },
    { district: "가동", impactLevel: "high" as const, households: 450, rerouting: "partial", valve: "normal", recovery: "2h" },
    { district: "베라카스", impactLevel: "high" as const, households: 800, rerouting: "active", valve: "normal", recovery: "6h" },
    { district: "캄퐁 아예르", impactLevel: "medium" as const, households: 200, rerouting: "none", valve: "normal", recovery: "1h 30m" },
    { district: "투퉁", impactLevel: "medium" as const, households: 350, rerouting: "none", valve: "normal", recovery: "3h" },
  ]

  const totalHouseholds = districtImpact.reduce((s, d) => s + d.households, 0)

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "수도 누수 관제" : "Water Monitoring", onClick: onBack },
        { label: language === "ko" ? "급수 영향 분석" : "Supply Impact" },
      ]}
      title={language === "ko" ? "ImpactResponseGroup: 급수 중단 영향 및 복구 현황" : "ImpactResponseGroup: Water Supply Disruption & Recovery"}
      subtitle={language === "ko" ? "영향 구역, 우회 급수, 밸브 차단 및 복구 예상 시간" : "Affected districts, rerouting, valve isolation, and recovery estimates"}
      onBack={onBack}
    >
      <div className="grid grid-cols-4 gap-3 mb-6">
        <DetailKpiCard label={language === "ko" ? "총 영향 세대" : "Total Affected"} value={totalHouseholds.toLocaleString()} highlight trend="up" trendValue="+200" icon={<Users className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "영향 구역 수" : "Affected Districts"} value={districtImpact.length} />
        <DetailKpiCard label={language === "ko" ? "우회 급수 중" : "Active Rerouting"} value={districtImpact.filter(d => d.rerouting === "active").length} icon={<ArrowRight className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "평균 복구 예정" : "Avg Recovery"} value="3h 26m" trend="down" trendValue="-20m" />
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        {districtImpact.map((d, i) => (
          <div key={i} className={cn("rounded-lg border p-4", {
            "border-destructive/40 bg-destructive/5": d.impactLevel === "critical",
            "border-amber-500/40 bg-amber-500/5": d.impactLevel === "high",
            "border-border bg-card/60": d.impactLevel === "medium" || d.impactLevel === "low",
          })}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-medium">{d.district}</h4>
                <p className="text-xs text-muted-foreground">{language === "ko" ? `영향 세대: ${d.households.toLocaleString()}` : `${d.households.toLocaleString()} households`}</p>
              </div>
              <SeverityIndicator severity={d.impactLevel} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-card/60 rounded p-2">
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? "우회 급수" : "Rerouting"}</p>
                <p className={cn("text-xs font-medium", { "text-emerald-400": d.rerouting === "active", "text-amber-400": d.rerouting === "partial", "text-muted-foreground": d.rerouting === "none" })}>
                  {d.rerouting === "active" ? (language === "ko" ? "활성" : "Active") : d.rerouting === "partial" ? (language === "ko" ? "일부" : "Partial") : (language === "ko" ? "없음" : "None")}
                </p>
              </div>
              <div className="bg-card/60 rounded p-2">
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? "밸브" : "Valve"}</p>
                <p className={cn("text-xs font-medium", d.valve === "isolated" ? "text-destructive" : "text-emerald-400")}>
                  {d.valve === "isolated" ? (language === "ko" ? "차단" : "Isolated") : (language === "ko" ? "정상" : "Normal")}
                </p>
              </div>
              <div className="bg-card/60 rounded p-2">
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? "복구 예정" : "Recovery"}</p>
                <p className="text-xs font-medium">{d.recovery}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h4 className="text-sm font-medium mb-3">{language === "ko" ? "구역별 영향 상세 테이블" : "District Impact Detail Table"}</h4>
      <DetailDataTable
        columns={[
          { key: "district", header: language === "ko" ? "지역" : "District" },
          { key: "impactLevel", header: language === "ko" ? "영향도" : "Impact", width: "80px", render: (d: typeof districtImpact[0]) => <SeverityIndicator severity={d.impactLevel} /> },
          { key: "households", header: language === "ko" ? "영향 세대" : "Households", width: "100px", render: (d: typeof districtImpact[0]) => <span className="font-mono text-xs">{d.households.toLocaleString()}</span> },
          { key: "rerouting", header: language === "ko" ? "우회 급수" : "Rerouting", width: "100px" },
          { key: "valve", header: language === "ko" ? "밸브 상태" : "Valve Status", width: "100px" },
          { key: "recovery", header: language === "ko" ? "복구 예정" : "Est. Recovery", width: "100px" },
        ]}
        data={districtImpact}
        getKey={(d) => d.district}
      />
    </DetailPageLayout>
  )
}

// ======== 6. SENSOR NETWORK DETAIL ========
function SensorNetworkDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()
  const [selected, setSelected] = useState<Sensor>(sensors[0])

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "수도 누수 관제" : "Water Monitoring", onClick: onBack },
        { label: language === "ko" ? "센서 네트워크 상세" : "Sensor Network Detail" },
      ]}
      title={language === "ko" ? "MonitoringTimelineGroup: 센서 네트워크 상태 및 인프라 모니터링" : "MonitoringTimelineGroup: Sensor Network Health & Infrastructure Monitoring"}
      subtitle={language === "ko" ? "센서 상태, 배터리, 연결성, 이상 수치 종합 현황" : "Sensor health, battery, connectivity, and anomaly overview"}
      onBack={onBack}
    >
      <div className="grid grid-cols-4 gap-3 mb-6">
        <DetailKpiCard label={language === "ko" ? "전체 센서" : "Total Sensors"} value={sensors.length} icon={<Activity className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "위험/경고" : "Critical/Warning"} value={`${sensors.filter(s => s.status === "critical").length}/${sensors.filter(s => s.status === "warning").length}`} highlight />
        <DetailKpiCard label={language === "ko" ? "평균 배터리" : "Avg Battery"} value={`${Math.round(sensors.reduce((s, se) => s + se.battery, 0) / sensors.length)}%`} icon={<Battery className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "저배터리 (<50%)" : "Low Battery (<50%)"} value={sensors.filter(s => s.battery < 50).length} trend="up" trendValue="+1" />
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Sensor cluster overview */}
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
            {language === "ko" ? "센서 목록" : "Sensor List"}
          </h4>
          {sensors.map(s => (
            <div
              key={s.id}
              onClick={() => setSelected(s)}
              className={cn(
                "p-3 rounded-lg border cursor-pointer transition-colors",
                selected.id === s.id ? "border-primary bg-primary/10" : "border-border bg-card/40 hover:bg-card/60"
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono font-medium">{s.sensorId}</span>
                <span className={cn("text-[10px] font-medium", { "text-destructive": s.status === "critical", "text-amber-400": s.status === "warning", "text-emerald-400": s.status === "normal", "text-muted-foreground": s.status === "offline" })}>
                  {s.status}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground">{s.district}</p>
              <div className="flex items-center gap-3 mt-1.5">
                <div className="flex items-center gap-1">
                  <Battery className="h-3 w-3 text-muted-foreground" />
                  <span className={cn("text-[10px]", s.battery < 50 ? "text-amber-400" : "text-muted-foreground")}>{s.battery}%</span>
                </div>
                <div className="flex items-center gap-1">
                  <Wifi className="h-3 w-3 text-emerald-400" />
                  <span className="text-[10px] text-muted-foreground">{s.lastReading}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Sensor detail */}
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-lg font-bold font-mono">{selected.sensorId}</p>
                <p className="text-xs text-muted-foreground">
                  {pickLocalized(language, selected.district, districtEnMap[selected.district])} · {selected.id}
                </p>
              </div>
              <span className={cn("text-xs font-medium px-2 py-1 rounded-full", { "bg-destructive/20 text-destructive": selected.status === "critical", "bg-amber-500/20 text-amber-400": selected.status === "warning", "bg-emerald-500/20 text-emerald-400": selected.status === "normal" })}>
                {selected.status}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: language === "ko" ? "압력" : "Pressure", value: `${selected.pressure} bar` },
                { label: language === "ko" ? "유량" : "Flow Rate", value: `${selected.flowRate} L/min` },
                { label: language === "ko" ? "배터리" : "Battery", value: `${selected.battery}%` },
                { label: language === "ko" ? "이상점수" : "Anomaly", value: `${selected.anomalyScore ?? 0}/100` },
                { label: language === "ko" ? "마지막 신호" : "Last Signal", value: selected.lastReading ?? "-" },
                { label: language === "ko" ? "연결 상태" : "Connectivity", value: language === "ko" ? "정상" : "Online" },
              ].map((item, i) => (
                <div key={i} className="bg-card rounded p-2">
                  <p className="text-[10px] text-muted-foreground">{item.label}</p>
                  <p className="text-xs font-medium">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Battery bar */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "배터리 & 연결성" : "Battery & Connectivity"}</h4>
            <div className="space-y-3">
              {sensors.slice(0, 5).map(s => (
                <div key={s.id} className="flex items-center gap-3">
                  <span className="text-[10px] font-mono text-muted-foreground w-14 shrink-0">{s.sensorId}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-border overflow-hidden">
                    <div
                      className={cn("h-full rounded-full", s.battery < 50 ? "bg-amber-500" : "bg-emerald-500")}
                      style={{ width: `${s.battery}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground w-8 text-right">{s.battery}%</span>
                  {s.status !== "offline" ? <Wifi className="h-3 w-3 text-emerald-400 shrink-0" /> : <WifiOff className="h-3 w-3 text-destructive shrink-0" />}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <DetailInsightPanel
            title={language === "ko" ? "정비 우선순위" : "Maintenance Priority"}
            insights={sensors
              .sort((a, b) => (b.anomalyScore ?? 0) - (a.anomalyScore ?? 0))
              .slice(0, 4)
              .map(s => ({
                label: s.sensorId,
                value: `이상: ${s.anomalyScore ?? 0}`,
                variant: (s.anomalyScore ?? 0) > 70 ? "critical" as const : (s.anomalyScore ?? 0) > 40 ? "warning" as const : "normal" as const,
              }))
            }
          />
          <RelatedActionsPanel
            actions={[
              { label: language === "ko" ? "현장 점검 요청" : "Request Inspection", icon: <MapPin className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "배터리 교체 일정" : "Schedule Battery Replacement", icon: <Battery className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "센서 재보정" : "Recalibrate Sensor", icon: <Activity className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>
      </div>

      <div className="mt-6">
        <h4 className="text-sm font-medium mb-3">{language === "ko" ? "전체 센서 상세 테이블" : "Full Sensor Detail Table"}</h4>
        <DetailDataTable
          columns={[
            { key: "sensorId", header: language === "ko" ? "센서 ID" : "Sensor ID", width: "100px", render: (s: Sensor) => <span className="font-mono text-xs">{s.sensorId}</span> },
            { key: "district", header: language === "ko" ? "지역" : "District", width: "110px" },
            { key: "pressure", header: language === "ko" ? "압력" : "Pressure", width: "90px", render: (s: Sensor) => <span className="font-mono text-xs">{s.pressure} bar</span> },
            { key: "flowRate", header: language === "ko" ? "유량" : "Flow", width: "90px", render: (s: Sensor) => <span className="font-mono text-xs">{s.flowRate}</span> },
            { key: "battery", header: language === "ko" ? "배터리" : "Battery", width: "70px", render: (s: Sensor) => <span className={cn("text-xs", s.battery < 50 ? "text-amber-400" : "")}>{s.battery}%</span> },
            { key: "status", header: language === "ko" ? "연결" : "Connectivity", width: "80px", render: (s: Sensor) => s.status !== "offline" ? <Wifi className="h-3.5 w-3.5 text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-destructive" /> },
            { key: "lastReading", header: language === "ko" ? "마지막 신호" : "Last Signal", width: "100px" },
            { key: "anomalyScore", header: language === "ko" ? "이상" : "Anomaly", width: "70px", render: (s: Sensor) => <span className={cn("font-mono text-xs", { "text-destructive": (s.anomalyScore ?? 0) > 70, "text-amber-400": (s.anomalyScore ?? 0) > 40 })}>{s.anomalyScore ?? 0}</span> },
          ]}
          data={sensors}
          selectedId={selected.id}
          onSelect={setSelected}
          getKey={(s) => s.id}
        />
      </div>
    </DetailPageLayout>
  )
}

// ======== ROUTER ========
export function WaterDetailPages({ page, onBack, onBackToDashboard }: WaterDetailPagesProps) {
  if (page === "gis") return <WaterGISDetail onBack={onBack} />
  if (page === "alerts") return <LeakageAlertsDetail onBack={onBack} />
  if (page === "pressure") return <PressureAnomalyDetail onBack={onBack} />
  if (page === "repair") return <RepairWorkflowDetail onBack={onBack} />
  if (page === "supply") return <WaterSupplyImpactDetail onBack={onBack} />
  if (page === "sensors") return <SensorNetworkDetail onBack={onBack} />
  return null
}
