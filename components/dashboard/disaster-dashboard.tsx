"use client"

import { useMemo, useState } from "react"
import { AppShell } from "./app-shell"
import { DashboardHeader } from "./dashboard-header"
import { SectionCard } from "./section-card"
import { MapPanel } from "./map-panel"
import { StatusBadge } from "./status-badge"
import { SeverityIndicator } from "./severity-indicator"
import { EmergencyStatusBanner } from "./emergency-status-banner"
import { IncidentTimeline } from "./incident-timeline"
import { ScenarioStatusCard } from "./scenario-status-card"
import { InfrastructureStatusPanel } from "./infrastructure-status-panel"
import { GisMapPanelIcon, infraTypeFromLegacy } from "@/components/icons/dashboard-icons"
import { ResponseWorkflowTracker } from "./response-workflow-tracker"
import { AlertClusterPanel } from "./alert-cluster-panel"
import { PanelExpandButton } from "./detail-page-components"
import { pickLocalized, useI18n } from "@/lib/i18n"
import { cn, panelScrollClass } from "@/lib/utils"
import { districtEnMap } from "@/lib/mock-data"
import {
  disasterIncidents,
  responseTeams,
  disasterKpis,
  shelters,
  roadClosures,
  infrastructureStatus,
  disasterTimeline,
  disasterWorkflow,
  disasterAlertClusters,
} from "@/lib/mock-data"
import {
  AlertTriangle,
  Users,
  Truck,
  CloudRain,
  ShieldAlert,
  Radio
} from "lucide-react"

type DisasterPanel = "gis" | "incidents" | "response" | "shelter" | "timeline"

interface DisasterDashboardProps {
  onBack: () => void
  onOpenDetail: (panel: DisasterPanel) => void
}

const GIS_PANEL_HEIGHT = "h-[400px] lg:h-[520px] xl:h-[600px]"

export function DisasterDashboard({ onBack, onOpenDetail }: DisasterDashboardProps) {
  const { language, t } = useI18n()
  const [selectedIncidentId, setSelectedIncidentId] = useState(disasterIncidents[0]?.id ?? "")

  const shelterOccupancy = shelters.reduce((acc, s) => acc + s.occupancy, 0)
  const shelterCapacity = shelters.reduce((acc, s) => acc + s.capacity, 0)
  const activeRoadClosures = roadClosures.filter((r) => r.status === "active").length
  const selectedIncident = useMemo(
    () => disasterIncidents.find((inc) => inc.id === selectedIncidentId) ?? disasterIncidents[0],
    [selectedIncidentId]
  )
  const relatedTeams = useMemo(
    () => responseTeams.filter((team) => selectedIncident?.assignedTeams?.includes(team.id)),
    [selectedIncident]
  )
  const relatedTimeline = useMemo(() => disasterTimeline.slice(-6), [])

  const infraItems = infrastructureStatus.map((inf) => ({
    id: inf.id,
    name: inf.name,
    nameEn: inf.nameEn,
    iconType: infraTypeFromLegacy(inf.type),
    status: inf.status,
    location: inf.district,
    locationEn: districtEnMap[inf.district] ?? inf.district,
    lastChecked: inf.lastChecked,
  }))

  return (
    <AppShell>
      <div className="min-h-screen flex flex-col bg-background">
        <DashboardHeader
          title={t("disaster.title")}
          subtitle={t("disaster.subtitle")}
          lastUpdated="2025-01-10 15:12:34"
          status="critical"
          onBack={onBack}
        />

        <main className="flex-1 p-4 lg:p-6 space-y-4 lg:space-y-6 overflow-auto">
          <EmergencyStatusBanner
            severity="emergency"
            title={t("disaster.heavyRainWarning")}
            message={t("disaster.bannerMessage")}
            timestamp="2025-01-10 09:30"
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
            <ScenarioStatusCard
              title={t("disaster.activeIncidents")}
              value={disasterKpis[0].value}
              subtitle={`${disasterKpis[0].trendValue} ${t("disaster.lastHour")}`}
              icon={AlertTriangle}
              status="critical"
            />
            <ScenarioStatusCard
              title={t("disaster.deployedTeams")}
              value={disasterKpis[2].value}
              subtitle={t("disaster.teamsOnSceneSubtitle")}
              icon={Truck}
              status="warning"
            />
            <ScenarioStatusCard
              title={t("disaster.evacuees")}
              value={shelterOccupancy}
              subtitle={`${t("disaster.capacityRate")}: ${Math.round(shelterOccupancy / shelterCapacity * 100)}%`}
              icon={Users}
              status="warning"
            />
            <ScenarioStatusCard
              title={t("disaster.roadClosures")}
              value={activeRoadClosures}
              subtitle={t("disaster.sectionsClosedCount")}
              icon={ShieldAlert}
              status="warning"
            />
          </div>

          <div className="grid lg:grid-cols-12 gap-4 lg:gap-6">
            <div className="lg:col-span-3 space-y-4">
              <SectionCard
                title={t("disaster.weatherAlert")}
                className="border-amber-500/30"
                helpId="disaster-weather"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-amber-500/10 rounded-lg border border-amber-500/20">
                    <CloudRain className="h-8 w-8 text-amber-400" />
                    <div>
                      <div className="font-medium text-amber-300">{t("disaster.heavyRainWarning")}</div>
                      <div className="text-xs text-muted-foreground">{t("disaster.bruneiMuaraRegion")}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="p-2 bg-secondary/30 rounded">
                      <div className="text-muted-foreground text-xs">{t("disaster.rainfall")}</div>
                      <div className="font-semibold">85mm/h</div>
                    </div>
                    <div className="p-2 bg-secondary/30 rounded">
                      <div className="text-muted-foreground text-xs">{t("disaster.wind")}</div>
                      <div className="font-semibold">45km/h</div>
                    </div>
                  </div>
                </div>
              </SectionCard>

              <SectionCard title={t("disaster.districtAlerts")} helpId="disaster-district-alerts">
                <AlertClusterPanel
                  clusters={disasterAlertClusters}
                  title=""
                  maxVisibleItems={3}
                />
              </SectionCard>

              <SectionCard
                title={t("disaster.shelterStatus")}
                helpId="disaster-shelter"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("shelter")} />}
              >
                <div className={cn("space-y-2 max-h-[232px]", panelScrollClass)}>
                  {shelters.map(shelter => {
                    const occupancyRate = shelter.occupancy / shelter.capacity
                    return (
                      <div key={shelter.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {pickLocalized(language, shelter.name, shelter.nameEn)}
                          </div>
                          <div className="text-xs text-muted-foreground">{shelter.occupancy}/{shelter.capacity}</div>
                        </div>
                        <div className={`px-2 py-0.5 rounded text-xs font-medium ${shelter.status === "full" ? "bg-red-500/20 text-red-400" : occupancyRate > 0.8 ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400"}`}>
                          {shelter.status === "full" ? t("disaster.shelterFull") : `${Math.round(occupancyRate * 100)}%`}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </SectionCard>

              <SectionCard title={t("disaster.infrastructureImpact")} helpId="disaster-infrastructure">
                <InfrastructureStatusPanel title="" items={infraItems} maxVisibleItems={3} />
              </SectionCard>
            </div>

            <div className="lg:col-span-6">
              <SectionCard
                title={t("disaster.situationMap")}
                helpId="disaster-situation-map"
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
                <MapPanel
                  incidents={disasterIncidents}
                  teams={responseTeams}
                  shelters={shelters}
                  roadClosures={roadClosures}
                  mode="disaster"
                  className={GIS_PANEL_HEIGHT}
                />
              </SectionCard>
            </div>

            <div className="lg:col-span-3 space-y-4">
              <SectionCard
                title={t("disaster.incidentList")}
                helpId="disaster-incident-list"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("incidents")} />}
              >
                <div className={cn("space-y-2 max-h-[232px]", panelScrollClass)}>
                  {disasterIncidents.map((incident) => (
                    <button
                      key={incident.id}
                      type="button"
                      onClick={() => setSelectedIncidentId(incident.id)}
                      className={`w-full rounded-md border px-3 py-2 text-left transition ${
                        incident.id === selectedIncident?.id
                          ? "border-primary bg-primary/10"
                          : "border-border bg-secondary/20 hover:bg-secondary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-muted-foreground">{incident.id}</span>
                        <SeverityIndicator severity={incident.severity} />
                      </div>
                      <div className="mt-1 text-sm font-medium truncate">
                        {pickLocalized(language, incident.title, incident.titleEn)}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {pickLocalized(language, incident.district, incident.districtEn)}
                      </div>
                    </button>
                  ))}
                </div>
              </SectionCard>

              <SectionCard
                title={t("disaster.selectedWorkflow")}
                helpId="disaster-workflow"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("timeline")} />}
              >
                <ResponseWorkflowTracker title="" steps={disasterWorkflow} compact />
              </SectionCard>

              <SectionCard
                title={t("disaster.selectedTeams")}
                helpId="disaster-response-teams"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("response")} />}
              >
                <div className="space-y-2">
                  {relatedTeams.length > 0 ? (
                    relatedTeams.map((team) => (
                      <div key={team.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {pickLocalized(language, team.team, team.teamEn)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {pickLocalized(language, team.eta, team.etaEn)}
                          </div>
                        </div>
                        <StatusBadge status={team.status} />
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-muted-foreground py-2">
                      {t("disaster.noTeamAssigned")}
                    </div>
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title={t("disaster.selectedTimeline")}
                helpId="disaster-timeline"
                headerAction={<PanelExpandButton onClick={() => onOpenDetail("timeline")} />}
              >
                <IncidentTimeline events={relatedTimeline} maxItems={6} />
              </SectionCard>
            </div>
          </div>
        </main>
      </div>
    </AppShell>
  )
}
