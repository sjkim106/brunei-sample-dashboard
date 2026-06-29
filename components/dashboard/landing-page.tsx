"use client"

import { AppShell } from "./app-shell"
import { DomainEntryCard } from "./domain-entry-card"
import { LanguageSwitcher } from "./language-switcher"
import { SettingsButton } from "@/components/settings/settings-button"
import { useI18n } from "@/lib/i18n"
import { AlertTriangle, Droplets, Shield } from "lucide-react"
import { disasterKpis, waterKpis, disasterIncidents, leakageAlerts } from "@/lib/mock-data"

interface LandingPageProps {
  onNavigate: (page: "disaster" | "water") => void
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { t, language } = useI18n()

  const activeIncidents = disasterIncidents.filter(i => i.status !== "resolved").length
  const criticalAlerts = leakageAlerts.filter(a => a.riskLevel === "critical").length

  return (
    <AppShell>
      <div className="min-h-screen flex flex-col bg-background">
        {/* Header */}
        <header className="px-6 lg:px-8 py-5 border-b border-border bg-card/80 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-xl lg:text-2xl font-bold text-foreground">
                  {language === "ko" ? "스마트 시티 통합 관제 플랫폼" : "Smart City Command Platform"}
                </h1>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {language === "ko" 
                    ? "Brunei Smart Nation 인프라 모니터링 시스템" 
                    : "Brunei Smart Nation Infrastructure Monitoring System"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                <span className="h-2 w-2 rounded-full bg-emerald-500 status-pulse" />
                <span className="text-xs text-emerald-400 font-medium">
                  {language === "ko" ? "시스템 정상" : "System Online"}
                </span>
              </div>
              <SettingsButton />
              <LanguageSwitcher />
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex items-center justify-center p-6 lg:p-8">
          <div className="max-w-5xl w-full">
            <div className="text-center mb-10 lg:mb-12">
              <h2 className="text-lg lg:text-xl font-semibold text-foreground mb-2">
                {language === "ko" ? "관제 도메인 선택" : "Select Control Domain"}
              </h2>
              <p className="text-muted-foreground text-sm lg:text-base">
                {language === "ko" 
                  ? "모니터링할 도메인을 선택하여 관제 대시보드에 진입하세요" 
                  : "Select a domain to enter the monitoring dashboard"}
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6 lg:gap-8">
              <DomainEntryCard
                title={language === "ko" ? "재난 대응 관제" : "Disaster Response"}
                description={language === "ko" 
                  ? "실시간 재난 모니터링, 비상 대응 조정, 현장 상황 관리" 
                  : "Real-time disaster monitoring, emergency response coordination, field situation management"}
                icon={<AlertTriangle className="h-8 w-8" />}
                kpis={[
                  { label: language === "ko" ? "활성 사고" : "Active Incidents", value: activeIncidents },
                  { label: language === "ko" ? "출동 팀" : "Response Teams", value: 7 },
                ]}
                primaryKpiLabel={language === "ko" ? "현재 상태" : "Current Status"}
                primaryKpiValue={language === "ko" ? "긴급 대응중" : "Emergency Active"}
                severity="critical"
                onClick={() => onNavigate("disaster")}
              />

              <DomainEntryCard
                title={language === "ko" ? "수도 누수 관제" : "Water Leakage Control"}
                description={language === "ko" 
                  ? "상수도 인프라 모니터링, 누수 탐지, 압력 분석, 수리 조정" 
                  : "Water infrastructure monitoring, leak detection, pressure analysis, repair coordination"}
                icon={<Droplets className="h-8 w-8" />}
                kpis={[
                  { label: language === "ko" ? "누수 경보" : "Leak Alerts", value: leakageAlerts.length },
                  { label: language === "ko" ? "위험 알림" : "Critical", value: criticalAlerts },
                ]}
                primaryKpiLabel={language === "ko" ? "현재 상태" : "Current Status"}
                primaryKpiValue={language === "ko" ? "이상 감지" : "Anomaly Detected"}
                severity="warning"
                onClick={() => onNavigate("water")}
              />
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="px-6 lg:px-8 py-4 border-t border-border bg-card/80">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {language === "ko" 
                ? "브루나이 스마트 시티 관제 센터" 
                : "Brunei Smart City Control Center"} - v1.0
            </p>
            <p className="text-xs text-muted-foreground">
              {language === "ko" 
                ? "정부 인프라 모니터링 시스템" 
                : "Government Infrastructure Monitoring System"}
            </p>
          </div>
        </footer>
      </div>
    </AppShell>
  )
}
