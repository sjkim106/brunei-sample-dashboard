"use client"

import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n"
import type { Status, Severity } from "@/types/dashboard"

interface StatusBadgeProps {
  status?: Status
  severity?: Severity
  className?: string
}

const statusStyles: Record<Status, string> = {
  active: "bg-red-500/20 text-red-400 border-red-500/30",
  responding: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  resolved: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  pending: "bg-slate-500/20 text-slate-400 border-slate-500/30",
  dispatched: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  "en-route": "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  "on-scene": "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
}

const severityStyles: Record<Severity, string> = {
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
  high: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  medium: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  low: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
}

export function StatusBadge({ status, severity, className }: StatusBadgeProps) {
  const { t } = useI18n()

  const statusLabels: Record<Status, string> = {
    active: t("common.statusActive"),
    responding: t("common.statusResponding"),
    resolved: t("common.statusResolved"),
    pending: t("common.statusPending"),
    dispatched: t("common.statusDispatched"),
    "en-route": t("common.statusEnRoute"),
    "on-scene": t("common.statusOnScene"),
  }

  const severityLabels: Record<Severity, string> = {
    critical: t("common.critical"),
    high: t("common.severityHigh"),
    medium: t("common.severityMedium"),
    low: t("common.severityLow"),
  }

  if (severity) {
    return (
      <span
        className={cn(
          "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border",
          severityStyles[severity],
          className
        )}
      >
        {severityLabels[severity]}
      </span>
    )
  }

  if (status) {
    return (
      <span
        className={cn(
          "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border",
          statusStyles[status],
          className
        )}
      >
        {statusLabels[status]}
      </span>
    )
  }

  return null
}
