"use client"

import { cn } from "@/lib/utils"
import { ArrowLeft, RefreshCw, Radio } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "./language-switcher"
import { SettingsButton } from "@/components/settings/settings-button"
import { useI18n } from "@/lib/i18n"

interface DashboardHeaderProps {
  title: string
  subtitle?: string
  lastUpdated: string
  status?: "operational" | "warning" | "critical"
  onBack?: () => void
  onRefresh?: () => void
  className?: string
}

const statusStyles = {
  operational: "bg-emerald-500",
  warning: "bg-amber-500 status-pulse",
  critical: "bg-red-500 status-pulse",
}

export function DashboardHeader({
  title,
  subtitle,
  lastUpdated,
  status = "operational",
  onBack,
  onRefresh,
  className,
}: DashboardHeaderProps) {
  const { t, language } = useI18n()

  const statusLabels = {
    operational: language === "ko" ? "정상 운영" : "Operational",
    warning: language === "ko" ? "주의 필요" : "Warning",
    critical: language === "ko" ? "긴급 상황" : "Critical",
  }

  return (
    <header
      className={cn(
        "flex items-center justify-between px-4 lg:px-6 py-3 border-b border-border bg-card/80 backdrop-blur-sm",
        className
      )}
    >
      <div className="flex items-center gap-3 lg:gap-4 min-w-0">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="text-muted-foreground hover:text-foreground flex-shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-lg lg:text-xl font-semibold text-foreground truncate">{title}</h1>
            {status === "critical" && (
              <div className="flex items-center gap-1.5 px-2 py-0.5 bg-red-500/20 rounded text-red-400 text-xs font-medium flex-shrink-0">
                <Radio className="h-3 w-3 status-pulse" />
                <span>LIVE</span>
              </div>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5 hidden sm:block">{subtitle}</p>
          )}
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs text-muted-foreground">
              {language === "ko" ? "최종 업데이트" : "Last updated"}: {lastUpdated}
            </span>
            <div className="flex items-center gap-1.5">
              <span className={cn("h-2 w-2 rounded-full", statusStyles[status])} />
              <span className="text-xs text-muted-foreground">{statusLabels[status]}</span>
            </div>
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-2 flex-shrink-0">
        <SettingsButton />
        <LanguageSwitcher />
        <Button 
          variant="outline" 
          size="sm" 
          className="gap-2 border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
          onClick={onRefresh}
        >
          <RefreshCw className="h-4 w-4" />
          <span className="hidden sm:inline">{language === "ko" ? "새로고침" : "Refresh"}</span>
        </Button>
      </div>
    </header>
  )
}
