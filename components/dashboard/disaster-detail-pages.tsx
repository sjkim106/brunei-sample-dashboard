"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import {
  AlertTriangle, Users, Truck, Home, Radio, Shield, MapPin,
  Clock, CheckCircle2, Circle, ArrowRight, Siren, Navigation,
  Building2, CloudRain, ChevronDown, Filter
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
  disasterIncidents,
  responseTeams,
  shelters,
  roadClosures,
  infrastructureStatus,
  disasterTimeline,
  disasterWorkflow,
  districts,
  districtEnMap,
} from "@/lib/mock-data"
import type { Incident, ResponseTeam, Shelter, RoadClosure } from "@/types/dashboard"
import { pickLocalized, useI18n } from "@/lib/i18n"

const MapPanel = dynamic(() => import("./map-panel").then(m => ({ default: m.MapPanel })), { ssr: false })

type DisasterDetailPage = "gis" | "incidents" | "response" | "shelter" | "timeline"

interface DisasterDetailPagesProps {
  page: DisasterDetailPage
  onBack: () => void
  onBackToDashboard: () => void
}

// ======== 1. GIS MAP DETAIL ========
function DisasterGISDetail({ onBack, onBackToDashboard }: { onBack: () => void; onBackToDashboard: () => void }) {
  const { language } = useI18n()
  const [selectedLayer, setSelectedLayer] = useState<string[]>(["incidents", "teams", "shelters"])

  const layers = [
    { id: "incidents", label: language === "ko" ? "사건 마커" : "Incidents" },
    { id: "teams", label: language === "ko" ? "대응팀" : "Response Teams" },
    { id: "shelters", label: language === "ko" ? "대피소" : "Shelters" },
    { id: "roads", label: language === "ko" ? "도로 통제" : "Road Closures" },
  ]

  const toggleLayer = (id: string) => {
    setSelectedLayer(prev => prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id])
  }

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "재난 대응 관제" : "Disaster Response", onClick: onBack },
        { label: language === "ko" ? "상황 지도 상세" : "GIS Map Detail" },
      ]}
      title={language === "ko" ? "GISOperationalWorkspace: 재난 상황 GIS 통합 지도" : "GISOperationalWorkspace: Disaster Situation GIS Map"}
      subtitle={language === "ko" ? "SituationSummaryGroup과 연결된 실시간 사건/대응팀/대피소 맥락" : "Real-time incident/team/shelter context linked from SituationSummaryGroup"}
      onBack={onBack}
      headerActions={
        <Button variant="destructive" size="sm" className="gap-2 text-xs">
          <Siren className="h-3.5 w-3.5" />
          {language === "ko" ? "비상 방송 발령" : "Issue Broadcast"}
        </Button>
      }
    >
      <div className="flex gap-4 h-[calc(100vh-220px)] min-h-[600px]">
        {/* Map */}
        <div className="flex-1 rounded-lg border border-border overflow-hidden relative">
          <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
            {layers.map(layer => (
              <button
                key={layer.id}
                onClick={() => toggleLayer(layer.id)}
                className={cn(
                  "px-2.5 py-1 rounded text-xs font-medium border transition-colors",
                  selectedLayer.includes(layer.id)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card/90 text-muted-foreground border-border hover:text-foreground"
                )}
              >
                {layer.label}
              </button>
            ))}
          </div>
          <MapPanel mode="disaster" />
        </div>

        {/* Side panel */}
        <div className="w-72 flex flex-col gap-3 overflow-y-auto shrink-0">
          {/* District summary */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-sm font-medium mb-3">{language === "ko" ? "구역별 현황" : "District Summary"}</h4>
            <div className="space-y-2">
              {districts.map(d => (
                <div key={d.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                  <div>
                    <p className="text-xs font-medium">{language === "ko" ? d.name : d.nameEn}</p>
                    <p className="text-[10px] text-muted-foreground">{language === "ko" ? `인구 ${(d.population! / 1000).toFixed(0)}천명` : `Pop. ${(d.population! / 1000).toFixed(0)}k`}</p>
                  </div>
                  <div className="flex gap-2 text-xs">
                    <span className="text-destructive font-mono">{d.incidentCount}</span>
                    <span className="text-muted-foreground">/</span>
                    <span className="text-amber-400 font-mono">{d.alertCount}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Action buttons */}
          <RelatedActionsPanel
            title={language === "ko" ? "운영 조치" : "Operational Actions"}
            actions={[
              { label: language === "ko" ? "팀 출동 지시" : "Dispatch Team", icon: <Truck className="h-3.5 w-3.5" />, variant: "outline" },
              { label: language === "ko" ? "도로 통제 등록" : "Mark Road Closure", icon: <Navigation className="h-3.5 w-3.5" />, variant: "outline" },
              { label: language === "ko" ? "대피소 현황 갱신" : "Open Shelter Status", icon: <Home className="h-3.5 w-3.5" />, variant: "outline" },
              { label: language === "ko" ? "비상 방송 발령" : "Issue Broadcast", icon: <Radio className="h-3.5 w-3.5" />, variant: "destructive" },
            ]}
          />

          {/* Active incidents mini list */}
          <div className="rounded-lg border border-border bg-card/60 p-4 flex-1">
            <h4 className="text-sm font-medium mb-3">{language === "ko" ? "활성 사건 목록" : "Active Incidents"}</h4>
            <div className="space-y-2">
              {disasterIncidents.slice(0, 5).map(inc => (
                <div key={inc.id} className="flex items-start gap-2 py-1.5 border-b border-border/50 last:border-0">
                  <SeverityIndicator severity={inc.severity} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{language === "ko" ? inc.title : inc.titleEn || inc.title}</p>
                    <p className="text-[10px] text-muted-foreground">{inc.location}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom incident table */}
      <div className="mt-4">
        <h4 className="text-sm font-medium mb-3">{language === "ko" ? "전체 사건 목록" : "All Incidents"}</h4>
        <DetailDataTable
          columns={[
            { key: "id", header: "ID", width: "100px", render: (i: Incident) => <span className="font-mono text-xs">{i.id}</span> },
            { key: "severity", header: language === "ko" ? "위험도" : "Severity", width: "80px", render: (i: Incident) => <SeverityIndicator severity={i.severity} /> },
            { key: "title", header: language === "ko" ? "사건명" : "Incident", render: (i: Incident) => <span className="text-xs">{language === "ko" ? i.title : i.titleEn || i.title}</span> },
            {
              key: "district",
              header: language === "ko" ? "지역" : "District",
              width: "130px",
              render: (i: Incident) => (
                <span className="text-xs">{pickLocalized(language, i.district, i.districtEn)}</span>
              ),
            },
            { key: "time", header: language === "ko" ? "시간" : "Time", width: "70px" },
            { key: "status", header: language === "ko" ? "상태" : "Status", width: "110px", render: (i: Incident) => <StatusBadge status={i.status} /> },
          ]}
          data={disasterIncidents}
          getKey={(i) => i.id}
        />
      </div>
    </DetailPageLayout>
  )
}

// ======== 2. PRIORITY INCIDENTS DETAIL ========
function PriorityIncidentsDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()
  const [selected, setSelected] = useState<Incident>(disasterIncidents[0])

  const workflowStages = ["감지", "확인", "출동", "진압", "완료"]

  const stageIndex: Record<string, number> = {
    active: 1, dispatched: 2, responding: 3, "on-scene": 3, resolved: 4, pending: 0
  }

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "재난 대응 관제" : "Disaster Response", onClick: onBack },
        { label: language === "ko" ? "우선 사건 상세" : "Priority Incidents" },
      ]}
      title={language === "ko" ? "ImpactResponseGroup: 우선 사건 분류 및 에스컬레이션" : "ImpactResponseGroup: Priority Incident Triage & Escalation"}
      subtitle={language === "ko" ? "영향(사건)과 조치(팀 배정)를 한 도메인에서 운영" : "Operate impact (incidents) and actions (team assignment) in one domain"}
      onBack={onBack}
    >
      <div className="grid grid-cols-12 gap-4">
        {/* Left: incident queue */}
        <div className="col-span-4 space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
            {language === "ko" ? "사건 대기열" : "Incident Queue"}
          </h4>
          {(["critical", "high", "medium", "low"] as const).map(sev => {
            const sevIncidents = disasterIncidents.filter(i => i.severity === sev)
            if (!sevIncidents.length) return null
            return (
              <div key={sev}>
                <div className="text-[10px] font-medium text-muted-foreground mb-1 uppercase">{sev}</div>
                {sevIncidents.map(inc => (
                  <div
                    key={inc.id}
                    onClick={() => setSelected(inc)}
                    className={cn(
                      "p-3 rounded-lg border cursor-pointer transition-colors mb-1",
                      selected.id === inc.id
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card/40 hover:bg-card/60"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-mono text-muted-foreground">{inc.id}</span>
                      <SeverityIndicator severity={inc.severity} />
                    </div>
                    <p className="text-xs font-medium truncate">{language === "ko" ? inc.title : inc.titleEn || inc.title}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{inc.location} · {inc.time}</p>
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        {/* Center: detail */}
        <div className="col-span-5 space-y-4">
          {/* Detail card */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-muted-foreground">{selected.id}</span>
                  <SeverityIndicator severity={selected.severity} />
                </div>
                <h3 className="text-sm font-semibold">{language === "ko" ? selected.title : selected.titleEn || selected.title}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selected.location} · {pickLocalized(language, selected.district, selected.districtEn)}
                </p>
              </div>
              <StatusBadge status={selected.status} />
            </div>
            {selected.description && (
              <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-3">{selected.description}</p>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="bg-card rounded p-2">
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? "감지 시간" : "Detected"}</p>
                <p className="text-sm font-mono font-medium">{selected.time}</p>
              </div>
              <div className="bg-card rounded p-2">
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? "영향 인원" : "Affected"}</p>
                <p className="text-sm font-medium">{selected.affectedPopulation?.toLocaleString() ?? "-"}명</p>
              </div>
            </div>
          </div>

          {/* Workflow stages */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "대응 단계" : "Response Workflow"}</h4>
            <div className="flex items-center gap-1">
              {workflowStages.map((stage, i) => {
                const current = stageIndex[selected.status] ?? 0
                const isDone = i < current
                const isCurrent = i === current
                return (
                  <div key={stage} className="flex items-center flex-1">
                    <div className={cn("flex flex-col items-center gap-1 flex-1")}>
                      <div className={cn("h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2", {
                        "bg-primary border-primary text-primary-foreground": isCurrent,
                        "bg-emerald-500 border-emerald-500 text-white": isDone,
                        "bg-card border-border text-muted-foreground": !isDone && !isCurrent,
                      })}>
                        {isDone ? "✓" : i + 1}
                      </div>
                      <span className="text-[9px] text-muted-foreground">{stage}</span>
                    </div>
                    {i < workflowStages.length - 1 && (
                      <div className={cn("h-px flex-1 mb-4", isDone ? "bg-emerald-500" : "bg-border")} />
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Assigned teams */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "배정 대응팀" : "Assigned Teams"}</h4>
            {responseTeams
              .filter(t => selected.assignedTeams?.includes(t.id))
              .map(team => (
                <div key={team.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <div>
                    <p className="text-xs font-medium">{language === "ko" ? team.team : team.teamEn || team.team}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {team.location} · ETA: {pickLocalized(language, team.eta, team.etaEn)}
                    </p>
                  </div>
                  <StatusBadge status={team.status} />
                </div>
              ))}
            {(!selected.assignedTeams || selected.assignedTeams.length === 0) && (
              <p className="text-xs text-muted-foreground">배정된 팀 없음</p>
            )}
          </div>

          {/* Checklist */}
          <DetailInsightPanel
            title={language === "ko" ? "권고 조치 체크리스트" : "Recommended Actions"}
            insights={[
              { label: "현장 접근로 확보", value: "완료", variant: "normal" },
              { label: "영향 구역 통제선 설정", value: "진행중", variant: "warning" },
              { label: "인근 주민 대피 안내", value: "대기", variant: "critical" },
              { label: "유관기관 통보", value: "완료", variant: "normal" },
            ]}
          />
        </div>

        {/* Right: actions + table */}
        <div className="col-span-3 space-y-4">
          <RelatedActionsPanel
            title={language === "ko" ? "즉시 조치" : "Immediate Actions"}
            actions={[
              { label: language === "ko" ? "추가 팀 출동" : "Dispatch More Teams", icon: <Truck className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "에스컬레이션" : "Escalate Incident", icon: <AlertTriangle className="h-3.5 w-3.5" />, variant: "destructive" },
              { label: language === "ko" ? "비상 방송" : "Emergency Broadcast", icon: <Radio className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "사건 종료 처리" : "Close Incident", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
            ]}
          />

          <DetailInsightPanel
            title={language === "ko" ? "사건 분석" : "Incident Analysis"}
            summary={language === "ko" ? "현재 강우량 기준 추가 침수 가능성 높음. 인근 구역 예비 대응 준비 권고." : "Based on current rainfall, high risk of additional flooding. Pre-position resources in adjacent districts."}
            insights={[
              { label: language === "ko" ? "위험도 추세" : "Severity Trend", value: language === "ko" ? "악화" : "Worsening", variant: "critical" },
              { label: language === "ko" ? "예상 지속시간" : "Est. Duration", value: "2-4h" },
              { label: language === "ko" ? "자원 충분도" : "Resource Adequacy", value: language === "ko" ? "부족" : "Insufficient", variant: "warning" },
            ]}
          />
        </div>
      </div>

      {/* Full incident table */}
      <div className="mt-6">
        <h4 className="text-sm font-medium mb-3">{language === "ko" ? "전체 사건 현황 테이블" : "Full Incident Table"}</h4>
        <DetailDataTable
          columns={[
            { key: "id", header: "ID", width: "100px", render: (i: Incident) => <span className="font-mono text-xs">{i.id}</span> },
            {
              key: "district",
              header: language === "ko" ? "지역" : "District",
              width: "130px",
              render: (i: Incident) => (
                <span className="text-xs">{pickLocalized(language, i.district, i.districtEn)}</span>
              ),
            },
            { key: "severity", header: language === "ko" ? "위험도" : "Severity", width: "80px", render: (i: Incident) => <SeverityIndicator severity={i.severity} /> },
            { key: "type", header: language === "ko" ? "유형" : "Type", width: "110px" },
            { key: "time", header: language === "ko" ? "감지 시간" : "Detected", width: "80px" },
            { key: "title", header: language === "ko" ? "배정팀" : "Assigned Teams", render: (i: Incident) => <span className="text-xs">{i.assignedTeams?.join(", ") ?? "-"}</span> },
            { key: "status", header: language === "ko" ? "상태" : "Status", width: "110px", render: (i: Incident) => <StatusBadge status={i.status} /> },
          ]}
          data={disasterIncidents}
          selectedId={selected.id}
          onSelect={setSelected}
          getKey={(i) => i.id}
        />
      </div>
    </DetailPageLayout>
  )
}

// ======== 3. EMERGENCY RESPONSE DETAIL ========
function EmergencyResponseDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()
  const [selected, setSelected] = useState<ResponseTeam>(responseTeams[0])

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "재난 대응 관제" : "Disaster Response", onClick: onBack },
        { label: language === "ko" ? "대응팀 현황 상세" : "Emergency Response Detail" },
      ]}
      title={language === "ko" ? "ImpactResponseGroup: 현장 대응팀 운용 관제" : "ImpactResponseGroup: Emergency Response Team Management"}
      subtitle={language === "ko" ? "팀 배치, 경로, ETA 및 자원 배분 현황" : "Team deployment, routes, ETA, and resource allocation"}
      onBack={onBack}
    >
      <div className="grid grid-cols-3 gap-4 mb-4">
        <DetailKpiCard label={language === "ko" ? "출동 팀" : "Deployed Teams"} value={responseTeams.length} trend="up" trendValue="+4" icon={<Users className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "현장 도착" : "On Scene"} value={responseTeams.filter(t => t.status === "on-scene").length} icon={<CheckCircle2 className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "이동중" : "En Route"} value={responseTeams.filter(t => t.status === "en-route" || t.status === "dispatched").length} icon={<Navigation className="h-4 w-4" />} />
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Team board */}
        <div className="col-span-4 space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
            {language === "ko" ? "팀 배치 현황" : "Team Deployment Board"}
          </h4>
          {responseTeams.map(team => (
            <div
              key={team.id}
              onClick={() => setSelected(team)}
              className={cn(
                "p-3 rounded-lg border cursor-pointer transition-colors",
                selected.id === team.id ? "border-primary bg-primary/10" : "border-border bg-card/40 hover:bg-card/60"
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium">{language === "ko" ? team.team : team.teamEn || team.team}</span>
                <StatusBadge status={team.status} />
              </div>
              <p className="text-[10px] text-muted-foreground">
                {team.incident} · ETA: {pickLocalized(language, team.eta, team.etaEn)}
              </p>
              <p className="text-[10px] text-muted-foreground">{team.location}</p>
            </div>
          ))}
        </div>

        {/* Team detail */}
        <div className="col-span-5 space-y-4">
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold">{language === "ko" ? selected.team : selected.teamEn || selected.team}</h3>
                <p className="text-xs text-muted-foreground">{selected.id} · {selected.type}</p>
              </div>
              <StatusBadge status={selected.status} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: language === "ko" ? "배정 사건" : "Incident", value: selected.incident },
                { label: language === "ko" ? "현재 위치" : "Location", value: selected.location },
                { label: language === "ko" ? "ETA" : "ETA", value: selected.eta },
                { label: language === "ko" ? "인원" : "Members", value: `${selected.members ?? "-"}명` },
              ].map((item, i) => (
                <div key={i} className="bg-card rounded p-2">
                  <p className="text-[10px] text-muted-foreground">{item.label}</p>
                  <p className="text-xs font-medium">{item.value}</p>
                </div>
              ))}
            </div>
            {selected.equipment && (
              <div className="mt-3 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground mb-1.5">{language === "ko" ? "장비" : "Equipment"}</p>
                <div className="flex flex-wrap gap-1">
                  {selected.equipment.map((eq, i) => (
                    <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-accent text-muted-foreground">{eq}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DetailInsightPanel
            title={language === "ko" ? "자원 배분 현황" : "Resource Allocation"}
            insights={[
              { label: language === "ko" ? "총 출동 인원" : "Total Personnel", value: `${responseTeams.reduce((s, t) => s + (t.members ?? 0), 0)}명` },
              { label: language === "ko" ? "차량 수" : "Vehicles", value: "12대" },
              { label: language === "ko" ? "SLA 준수율" : "SLA Compliance", value: "86%", variant: "warning" },
              { label: language === "ko" ? "평균 ETA" : "Avg ETA", value: "4.2분" },
            ]}
          />
        </div>

        {/* Actions + comm log */}
        <div className="col-span-3 space-y-4">
          <RelatedActionsPanel
            actions={[
              { label: language === "ko" ? "팀 재배치" : "Reassign Team", icon: <ArrowRight className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "증원 요청" : "Request Reinforcement", icon: <Users className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "통신 연결" : "Open Comms", icon: <Radio className="h-3.5 w-3.5" /> },
            ]}
          />
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "통신 로그" : "Communication Log"}</h4>
            <div className="space-y-2">
              {[
                { time: "15:12", msg: "Alpha팀: 현장 진입 완료, 수위 1.2m" },
                { time: "15:05", msg: "지휘본부: 추가 보트 2대 지원 요청" },
                { time: "14:58", msg: "Delta팀: 차량 고립자 2명 구조 완료" },
                { time: "14:45", msg: "Golf팀: 응급환자 이송 시작" },
              ].map((log, i) => (
                <div key={i} className="flex gap-2 text-xs">
                  <span className="font-mono text-muted-foreground shrink-0">{log.time}</span>
                  <span className="text-foreground/80">{log.msg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h4 className="text-sm font-medium mb-3">{language === "ko" ? "대응팀 전체 현황" : "Full Response Team Table"}</h4>
        <DetailDataTable
          columns={[
            { key: "id", header: language === "ko" ? "팀" : "Team", render: (t: ResponseTeam) => <span className="text-xs font-medium">{language === "ko" ? t.team : t.teamEn || t.team}</span> },
            { key: "location", header: language === "ko" ? "현재 위치" : "Location", width: "130px" },
            { key: "incident", header: language === "ko" ? "배정 사건" : "Incident", width: "100px" },
            { key: "eta", header: "ETA", width: "90px" },
            { key: "members", header: language === "ko" ? "인원" : "Members", width: "60px" },
            { key: "status", header: language === "ko" ? "상태" : "Status", width: "110px", render: (t: ResponseTeam) => <StatusBadge status={t.status} /> },
          ]}
          data={responseTeams}
          selectedId={selected.id}
          onSelect={setSelected}
          getKey={(t) => t.id}
        />
      </div>
    </DetailPageLayout>
  )
}

// ======== 4. SHELTER & ROAD CLOSURE DETAIL ========
function ShelterRoadDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "재난 대응 관제" : "Disaster Response", onClick: onBack },
        { label: language === "ko" ? "대피소 & 도로 통제" : "Shelter & Road Closures" },
      ]}
      title={language === "ko" ? "ImpactResponseGroup: 대피소 및 도로 통제 현황" : "ImpactResponseGroup: Shelter Capacity & Road Closure Status"}
      subtitle={language === "ko" ? "대피 지원 및 교통 통제 현황 모니터링" : "Evacuation support and traffic disruption monitoring"}
      onBack={onBack}
      headerActions={
        <Button variant="outline" size="sm" className="gap-2 text-xs border-border text-muted-foreground">
          <Radio className="h-3.5 w-3.5" />
          {language === "ko" ? "공공 방송 상태" : "Public Notice Status"}
        </Button>
      }
    >
      {/* KPIs */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        <DetailKpiCard label={language === "ko" ? "운영 대피소" : "Open Shelters"} value={shelters.filter(s => s.status !== "closed").length} icon={<Home className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "총 대피 인원" : "Total Evacuees"} value={shelters.reduce((s, sh) => s + sh.occupancy, 0)} trend="up" trendValue="+185" />
        <DetailKpiCard label={language === "ko" ? "수용 가능 잔여" : "Remaining Capacity"} value={shelters.reduce((s, sh) => s + (sh.capacity - sh.occupancy), 0)} trend="down" trendValue="-185" />
        <DetailKpiCard label={language === "ko" ? "통제 도로" : "Closed Roads"} value={roadClosures.filter(r => r.status === "active").length} highlight />
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        {/* Shelter cards */}
        <div>
          <h4 className="text-sm font-medium mb-3">{language === "ko" ? "대피소 수용 현황" : "Shelter Capacity"}</h4>
          <div className="space-y-3">
            {shelters.map(shelter => {
              const pct = Math.round((shelter.occupancy / shelter.capacity) * 100)
              return (
                <div key={shelter.id} className="rounded-lg border border-border bg-card/60 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-xs font-medium">{language === "ko" ? shelter.name : shelter.nameEn || shelter.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {pickLocalized(language, shelter.district, districtEnMap[shelter.district])}
                      </p>
                    </div>
                    <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium", {
                      "bg-emerald-500/20 text-emerald-400": shelter.status === "open",
                      "bg-destructive/20 text-destructive": shelter.status === "full",
                      "bg-muted text-muted-foreground": shelter.status === "closed",
                    })}>
                      {shelter.status === "open" ? (language === "ko" ? "운영중" : "Open") : shelter.status === "full" ? (language === "ko" ? "만원" : "Full") : (language === "ko" ? "폐쇄" : "Closed")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-border overflow-hidden">
                      <div
                        className={cn("h-full rounded-full transition-all", pct >= 90 ? "bg-destructive" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500")}
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono text-muted-foreground shrink-0">{shelter.occupancy}/{shelter.capacity}</span>
                    <span className="text-xs text-muted-foreground shrink-0">{pct}%</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Road closures */}
        <div>
          <h4 className="text-sm font-medium mb-3">{language === "ko" ? "도로 통제 현황" : "Road Closure Status"}</h4>
          <div className="space-y-2">
            {roadClosures.map(road => (
              <div key={road.id} className="rounded-lg border border-border bg-card/60 p-3">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="text-xs font-medium">{road.road}</p>
                  <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0", {
                    "bg-destructive/20 text-destructive": road.status === "active",
                    "bg-amber-500/20 text-amber-400": road.status === "clearing",
                    "bg-emerald-500/20 text-emerald-400": road.status === "reopened",
                  })}>
                    {road.status === "active" ? (language === "ko" ? "통제중" : "Closed") : road.status === "clearing" ? (language === "ko" ? "해제중" : "Clearing") : (language === "ko" ? "개통" : "Open")}
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground">{language === "ko" ? road.reason : road.reasonEn || road.reason}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {pickLocalized(language, road.district, districtEnMap[road.district])}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full table */}
      <h4 className="text-sm font-medium mb-3">{language === "ko" ? "대피소 상세 테이블" : "Shelter Detail Table"}</h4>
      <DetailDataTable
        columns={[
          { key: "id", header: "ID", width: "80px", render: (s: Shelter) => <span className="font-mono text-xs">{s.id}</span> },
          { key: "name", header: language === "ko" ? "시설명" : "Facility", render: (s: Shelter) => <span className="text-xs">{language === "ko" ? s.name : s.nameEn || s.name}</span> },
          { key: "district", header: language === "ko" ? "지역" : "District", width: "130px" },
          { key: "capacity", header: language === "ko" ? "수용 인원" : "Capacity", width: "80px" },
          { key: "occupancy", header: language === "ko" ? "현재 인원" : "Occupancy", width: "80px" },
          { key: "status", header: language === "ko" ? "상태" : "Status", width: "80px", render: (s: Shelter) => (
            <span className={cn("text-xs font-medium", s.status === "open" ? "text-emerald-400" : s.status === "full" ? "text-destructive" : "text-muted-foreground")}>
              {s.status}
            </span>
          )},
        ]}
        data={shelters}
        getKey={(s) => s.id}
      />
    </DetailPageLayout>
  )
}

// ======== 5. TIMELINE DETAIL ========
function DisasterTimelineDetail({ onBack }: { onBack: () => void }) {
  const { language } = useI18n()
  const [filter, setFilter] = useState<string>("all")

  const stages = [
    { id: "all", label: language === "ko" ? "전체" : "All" },
    { id: "critical", label: language === "ko" ? "위험" : "Critical" },
    { id: "alert", label: language === "ko" ? "경보" : "Alert" },
    { id: "dispatch", label: language === "ko" ? "출동" : "Dispatch" },
  ]

  const filtered = filter === "all" ? disasterTimeline : disasterTimeline.filter(e => e.type === filter)

  return (
    <DetailPageLayout
      breadcrumbs={[
        { label: language === "ko" ? "재난 대응 관제" : "Disaster Response", onClick: onBack },
        { label: language === "ko" ? "상황 타임라인" : "Situation Timeline" },
      ]}
      title={language === "ko" ? "MonitoringTimelineGroup: 재난 대응 상황 타임라인" : "MonitoringTimelineGroup: Disaster Response Timeline"}
      subtitle={language === "ko" ? "경보 발령부터 복구까지 시간대별 대응 기록" : "Chronological record from warning to recovery"}
      onBack={onBack}
      headerActions={
        <Button variant="outline" size="sm" className="gap-2 text-xs border-border text-muted-foreground">
          {language === "ko" ? "보고서 내보내기" : "Export Report"}
        </Button>
      }
    >
      <div className="grid grid-cols-3 gap-4 mb-6">
        <DetailKpiCard label={language === "ko" ? "총 이벤트" : "Total Events"} value={disasterTimeline.length} icon={<Clock className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "긴급 이벤트" : "Critical Events"} value={disasterTimeline.filter(e => e.type === "critical").length} highlight icon={<AlertTriangle className="h-4 w-4" />} />
        <DetailKpiCard label={language === "ko" ? "출동 이벤트" : "Dispatch Events"} value={disasterTimeline.filter(e => e.type === "dispatch").length} icon={<Truck className="h-4 w-4" />} />
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          {/* Filter */}
          <div className="flex gap-2 mb-4">
            {stages.map(s => (
              <button
                key={s.id}
                onClick={() => setFilter(s.id)}
                className={cn(
                  "px-3 py-1.5 rounded text-xs font-medium border transition-colors",
                  filter === s.id ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground bg-card/40"
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Timeline */}
          <div className="rounded-lg border border-border bg-card/60 p-5">
            <DetailTimeline
              items={filtered.map(e => ({
                ...e,
                note: e.type === "critical" ? (language === "ko" ? "즉각 대응 필요" : "Immediate response required") : undefined
              }))}
            />
          </div>
        </div>

        <div className="space-y-4">
          {/* Workflow stages */}
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <h4 className="text-xs font-medium mb-3">{language === "ko" ? "대응 단계 진행도" : "Response Stage Progress"}</h4>
            <div className="space-y-2">
              {disasterWorkflow.map(step => (
                <div key={step.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={cn("h-2 w-2 rounded-full shrink-0", {
                      "bg-emerald-500": step.status === "completed",
                      "bg-primary animate-pulse": step.status === "current",
                      "bg-border": step.status === "pending",
                    })} />
                    <span className="text-xs truncate">{pickLocalized(language, step.label, step.labelEn)}</span>
                  </div>
                  {step.time && <span className="text-[10px] font-mono text-muted-foreground shrink-0">{step.time}</span>}
                </div>
              ))}
            </div>
          </div>

          <DetailInsightPanel
            title={language === "ko" ? "대응 요약" : "Response Summary"}
            insights={[
              { label: language === "ko" ? "경보 발령 ~ 출동" : "Alert to Dispatch", value: "30분" },
              { label: language === "ko" ? "평균 현장 도착" : "Avg On-Scene Time", value: "18분" },
              { label: language === "ko" ? "총 대응 시간" : "Total Response Time", value: "5h 40m" },
              { label: language === "ko" ? "활성 단계" : "Active Stage", value: language === "ko" ? "구조 작업" : "Rescue Ops", variant: "warning" },
            ]}
          />

          <RelatedActionsPanel
            actions={[
              { label: language === "ko" ? "이벤트 주석 추가" : "Add Event Note", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
              { label: language === "ko" ? "보고서 생성" : "Generate Report", icon: <Shield className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>
      </div>
    </DetailPageLayout>
  )
}

// ======== ROUTER ========
export function DisasterDetailPages({ page, onBack, onBackToDashboard }: DisasterDetailPagesProps) {
  const props = { onBack }
  if (page === "gis") return <DisasterGISDetail onBack={onBack} onBackToDashboard={onBackToDashboard} />
  if (page === "incidents") return <PriorityIncidentsDetail {...props} />
  if (page === "response") return <EmergencyResponseDetail {...props} />
  if (page === "shelter") return <ShelterRoadDetail {...props} />
  if (page === "timeline") return <DisasterTimelineDetail {...props} />
  return null
}
