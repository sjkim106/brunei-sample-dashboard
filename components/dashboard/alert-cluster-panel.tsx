"use client"

import { cn, panelScrollClass } from "@/lib/utils"
import { useGis } from "@/lib/gis-context"
import { pickLocalized, useI18n } from "@/lib/i18n"
import { AlertTriangle, ChevronRight } from "lucide-react"

export interface AlertCluster {
  id: string
  district: string
  districtEn?: string
  alertCount: number
  criticalCount: number
  lat: number
  lng: number
  topAlert?: string
  topAlertEn?: string
  nrwPercent?: number
  riskLevel?: string
}

/** 클러스터 행 1개 높이(px) — p-3 + 2줄 텍스트 + NRW 라인 */
const CLUSTER_ROW_HEIGHT = 76
const CLUSTER_ROW_GAP = 8

interface AlertClusterPanelProps {
  clusters: AlertCluster[]
  title: string
  onViewAll?: () => void
  onClusterClick?: (cluster: AlertCluster) => void
  selectedDistrict?: string
  /** 설정 시 리스트를 스크롤하고 한 화면에 보이는 개수 제한 (예: 3) */
  maxVisibleItems?: number
}

export function AlertClusterPanel({
  clusters,
  title,
  onViewAll,
  onClusterClick,
  selectedDistrict,
  maxVisibleItems,
}: AlertClusterPanelProps) {
  const { language } = useI18n()
  const { selection, selectItem, focusOnLocation } = useGis()

  const handleClusterClick = (cluster: AlertCluster) => {
    if (onClusterClick) {
      onClusterClick(cluster)
      return
    }
    selectItem("district", cluster.id)
    focusOnLocation(cluster.lat, cluster.lng, 14)
  }

  const sortedClusters = [...clusters].sort((a, b) => b.criticalCount - a.criticalCount)

  const listMaxHeight =
    maxVisibleItems != null && maxVisibleItems > 0
      ? maxVisibleItems * CLUSTER_ROW_HEIGHT +
        (maxVisibleItems - 1) * CLUSTER_ROW_GAP
      : undefined

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{title}</span>
        {onViewAll && (
          <button
            onClick={onViewAll}
            className="text-xs text-primary hover:underline flex items-center gap-1"
          >
            View All
            <ChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>

      <div
        className={cn("space-y-2", listMaxHeight != null && panelScrollClass)}
        style={listMaxHeight != null ? { maxHeight: listMaxHeight } : undefined}
      >
        {sortedClusters.map((cluster) => {
          const isSelected =
            selectedDistrict === cluster.district ||
            (selection.type === "district" && selection.id === cluster.id)
          const severity =
            cluster.criticalCount >= 3
              ? "critical"
              : cluster.criticalCount >= 1
              ? "warning"
              : "normal"

          return (
            <div
              key={cluster.id}
              onClick={() => handleClusterClick(cluster)}
              className={cn(
                "flex items-center justify-between p-3 rounded-md border cursor-pointer transition-all",
                "hover:bg-secondary/50",
                severity === "critical" && "border-red-500/30 bg-red-500/5",
                severity === "warning" && "border-amber-500/30 bg-amber-500/5",
                severity === "normal" && "border-border bg-card/50",
                isSelected && "ring-2 ring-primary"
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "p-1.5 rounded",
                    severity === "critical" && "bg-red-500/20 text-red-400",
                    severity === "warning" && "bg-amber-500/20 text-amber-400",
                    severity === "normal" && "bg-muted text-muted-foreground"
                  )}
                >
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-sm font-medium block">
                    {pickLocalized(language, cluster.district, cluster.districtEn)}
                  </span>
                  {cluster.topAlert && (
                    <span className="text-xs text-muted-foreground">
                      {pickLocalized(language, cluster.topAlert, cluster.topAlertEn)}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-2 justify-end">
                  <span className="text-lg font-bold">{cluster.alertCount}</span>
                  {cluster.criticalCount > 0 && (
                    <span className="px-1.5 py-0.5 text-xs font-medium bg-red-500/20 text-red-400 rounded">
                      {cluster.criticalCount} critical
                    </span>
                  )}
                </div>
                {cluster.nrwPercent != null && (
                  <span className="text-[10px] text-muted-foreground font-mono">
                    NRW {cluster.nrwPercent}%
                    {cluster.riskLevel ? ` · ${cluster.riskLevel}` : ""}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
