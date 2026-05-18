"use client"

import { cn } from "@/lib/utils"
import { LucideIcon } from "lucide-react"
import type { PanelHelpId } from "@/lib/panel-help"
import { PanelHelpButton } from "./panel-help-button"

interface ScenarioStatusCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  status?: "normal" | "warning" | "critical" | "emergency"
  trend?: { value: number; label: string }
  onClick?: () => void
  isSelected?: boolean
  helpId?: PanelHelpId
}

const statusStyles = {
  normal: "border-emerald-500/30 bg-emerald-500/5",
  warning: "border-amber-500/30 bg-amber-500/5",
  critical: "border-orange-500/30 bg-orange-500/5",
  emergency: "border-red-500/30 bg-red-500/5",
}

const iconStatusStyles = {
  normal: "text-emerald-400 bg-emerald-500/20",
  warning: "text-amber-400 bg-amber-500/20",
  critical: "text-orange-400 bg-orange-500/20",
  emergency: "text-red-400 bg-red-500/20",
}

const valueStatusStyles = {
  normal: "text-emerald-400",
  warning: "text-amber-400",
  critical: "text-orange-400",
  emergency: "text-red-400",
}

export function ScenarioStatusCard({
  title,
  value,
  subtitle,
  icon: Icon,
  status = "normal",
  trend,
  onClick,
  isSelected,
  helpId,
}: ScenarioStatusCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "relative p-4 rounded-lg border bg-card/50 transition-all duration-200",
        statusStyles[status],
        onClick && "cursor-pointer hover:bg-card/80",
        isSelected && "ring-2 ring-primary gis-selected"
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-2 min-w-0 flex-1">
          <div className="flex items-center gap-0.5 min-w-0 w-fit max-w-full">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {title}
            </span>
            {helpId ? (
              <PanelHelpButton panelId={helpId} className="h-5 w-5 shrink-0" />
            ) : null}
          </div>
          <div className="flex items-baseline gap-2">
            <span className={cn("text-2xl font-bold", valueStatusStyles[status])}>
              {value}
            </span>
            {trend && (
              <span
                className={cn(
                  "text-xs font-medium",
                  trend.value > 0 ? "text-red-400" : trend.value < 0 ? "text-emerald-400" : "text-muted-foreground"
                )}
              >
                {trend.value > 0 ? "+" : ""}{trend.value}% {trend.label}
              </span>
            )}
          </div>
          {subtitle && (
            <span className="text-xs text-muted-foreground">{subtitle}</span>
          )}
        </div>
        <div className={cn("p-2 rounded-lg", iconStatusStyles[status])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  )
}
