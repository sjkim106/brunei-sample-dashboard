"use client"

import type { ReactNode } from "react"
import { cn, panelScrollClass } from "@/lib/utils"
import { pickLocalized, useI18n } from "@/lib/i18n"
import {
  InfrastructureIcon,
  InfrastructurePanelIcon,
  getInfraIconType,
  type InfraIconType,
} from "@/components/icons/dashboard-icons"
import { CheckCircle2, AlertTriangle, XCircle, MinusCircle } from "lucide-react"

type InfraStatus = "operational" | "degraded" | "critical" | "offline"

export interface InfrastructureItem {
  id: string
  name: string
  nameEn?: string
  district?: string
  iconType?: InfraIconType
  status: InfraStatus
  location?: string
  locationEn?: string
  lastChecked?: string
  details?: string
  detailsEn?: string
}

const INFRA_ROW_HEIGHT = 64
const INFRA_ROW_GAP = 8

interface InfrastructureStatusPanelProps {
  title: string
  items: InfrastructureItem[]
  onItemClick?: (item: InfrastructureItem) => void
  selectedId?: string
  maxVisibleItems?: number
}

const statusIcons: Record<InfraStatus, ReactNode> = {
  operational: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
  degraded: <AlertTriangle className="h-4 w-4 text-amber-400" />,
  critical: <XCircle className="h-4 w-4 text-red-400" />,
  offline: <MinusCircle className="h-4 w-4 text-slate-500" />,
}

const statusLabels: Record<InfraStatus, string> = {
  operational: "Operational",
  degraded: "Degraded",
  critical: "Critical",
  offline: "Offline",
}

const statusColors: Record<InfraStatus, string> = {
  operational: "text-emerald-400",
  degraded: "text-amber-400",
  critical: "text-red-400",
  offline: "text-slate-500",
}

const statusIconBg: Record<InfraStatus, string> = {
  operational: "bg-emerald-500/15 text-emerald-400",
  degraded: "bg-amber-500/15 text-amber-400",
  critical: "bg-red-500/15 text-red-400",
  offline: "bg-slate-500/15 text-slate-400",
}

export function InfrastructureStatusPanel({
  title,
  items,
  onItemClick,
  selectedId,
  maxVisibleItems,
}: InfrastructureStatusPanelProps) {
  const { language } = useI18n()
  const operationalCount = items.filter((i) => i.status === "operational").length
  const totalCount = items.length

  const listMaxHeight =
    maxVisibleItems != null && maxVisibleItems > 0
      ? maxVisibleItems * INFRA_ROW_HEIGHT + (maxVisibleItems - 1) * INFRA_ROW_GAP
      : undefined

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <InfrastructurePanelIcon className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">{title}</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {operationalCount}/{totalCount} operational
        </span>
      </div>

      <div
        className={cn("space-y-2", listMaxHeight != null && panelScrollClass)}
        style={listMaxHeight != null ? { maxHeight: listMaxHeight } : undefined}
      >
        {items.map((item) => {
          const iconType = getInfraIconType(item)
          return (
            <div
              key={item.id}
              onClick={() => onItemClick?.(item)}
              className={cn(
                "flex items-center justify-between p-2.5 rounded-md bg-secondary/30 border border-transparent transition-all",
                onItemClick && "cursor-pointer hover:bg-secondary/50 hover:border-border",
                selectedId === item.id && "border-primary bg-primary/10"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-md border border-border/50",
                    statusIconBg[item.status]
                  )}
                >
                  <InfrastructureIcon type={iconType} size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-medium block truncate">
                    {pickLocalized(language, item.name, item.nameEn)}
                  </span>
                  {item.location && (
                    <span className="text-xs text-muted-foreground">
                      {pickLocalized(language, item.location, item.locationEn)}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right flex-shrink-0 flex flex-col items-end gap-0.5">
                <div className="flex items-center gap-1">
                  {statusIcons[item.status]}
                  <span className={cn("text-xs font-medium", statusColors[item.status])}>
                    {statusLabels[item.status]}
                  </span>
                </div>
                {item.lastChecked && (
                  <span className="text-xs text-muted-foreground">{item.lastChecked}</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
