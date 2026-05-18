"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"
import { useI18n } from "@/lib/i18n"

interface KpiSummary {
  label: string
  value: string | number
}

interface DomainEntryCardProps {
  title: string
  description: string
  icon: React.ReactNode
  kpis: KpiSummary[]
  primaryKpiLabel: string
  primaryKpiValue: string | number
  severity?: "normal" | "warning" | "critical"
  onClick: () => void
  className?: string
}

const severityStyles = {
  normal: "border-emerald-500/30 hover:border-emerald-500/50",
  warning: "border-amber-500/30 hover:border-amber-500/50",
  critical: "border-red-500/30 hover:border-red-500/50",
}

const severityIndicator = {
  normal: "bg-emerald-500",
  warning: "bg-amber-500 status-pulse",
  critical: "bg-red-500 status-pulse",
}

const severityIconBg = {
  normal: "bg-emerald-500/10 text-emerald-400",
  warning: "bg-amber-500/10 text-amber-400",
  critical: "bg-red-500/10 text-red-400",
}

export function DomainEntryCard({
  title,
  description,
  icon,
  kpis,
  primaryKpiLabel,
  primaryKpiValue,
  severity = "normal",
  onClick,
  className,
}: DomainEntryCardProps) {
  const { language } = useI18n()

  const handleClick = () => {
    console.log("[v0] DomainEntryCard clicked, severity:", severity)
    onClick()
  }

  return (
    <div
      className={cn(
        "group relative rounded-xl border-2 bg-card/50 p-6 transition-all hover:bg-card/80 cursor-pointer",
        severityStyles[severity],
        className
      )}
      onClick={handleClick}
    >
      <div className="absolute top-4 right-4">
        <span className={cn("h-3 w-3 rounded-full inline-block", severityIndicator[severity])} />
      </div>

      <div className="flex items-start gap-4 mb-6">
        <div className={cn("p-3 rounded-lg", severityIconBg[severity])}>
          {icon}
        </div>
        <div>
          <h3 className="text-xl font-semibold text-foreground mb-1">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="space-y-1">
            <p className="text-xs text-muted-foreground">{kpi.label}</p>
            <p className="text-lg font-semibold text-foreground">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg bg-secondary/50 p-4 mb-6 border border-border">
        <p className="text-xs text-muted-foreground mb-1">{primaryKpiLabel}</p>
        <p className={cn(
          "text-xl font-bold",
          severity === "critical" && "text-red-400",
          severity === "warning" && "text-amber-400",
          severity === "normal" && "text-emerald-400"
        )}>
          {primaryKpiValue}
        </p>
      </div>

      <Button
        className="w-full gap-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20"
        variant="outline"
        onClick={(e) => {
          e.stopPropagation()
          console.log("[v0] Button inside DomainEntryCard clicked")
          handleClick()
        }}
      >
        {language === "ko" ? "관제 대시보드 진입" : "Enter Dashboard"}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </Button>
    </div>
  )
}
