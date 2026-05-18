"use client"

import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n"
import type { WaterMapLayerId, WaterMapLayers } from "@/lib/sample-data/map-layers"

const LAYER_LABELS: Record<WaterMapLayerId, { ko: string; en: string }> = {
  adminZones: { ko: "행정구역", en: "Districts" },
  alerts: { ko: "누수", en: "Leaks" },
  sensors: { ko: "압력센서", en: "Pressure" },
  pipes: { ko: "DMA 배관", en: "DMA Pipes" },
  repair: { ko: "수리팀", en: "Repair" },
  valves: { ko: "밸브", en: "Valves" },
  flowMeters: { ko: "유량계", en: "Flow" },
  reservoirs: { ko: "저수조", en: "Reservoir" },
  prv: { ko: "가압장", en: "PRV" },
}

interface WaterMapControlsProps {
  layers: WaterMapLayers
  onLayersChange: (layers: WaterMapLayers) => void
  className?: string
  compact?: boolean
}

export function WaterMapControls({
  layers,
  onLayersChange,
  className,
  compact,
}: WaterMapControlsProps) {
  const { language } = useI18n()
  const isKo = language === "ko"

  const toggle = (id: WaterMapLayerId) => {
    onLayersChange({ ...layers, [id]: !layers[id] })
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-md border border-border/60 bg-card/95 p-2 backdrop-blur-sm",
        className
      )}
    >
      <div className={cn("flex flex-wrap gap-1", compact ? "max-w-[220px]" : "")}>
        <span className="text-[10px] text-muted-foreground w-full mb-0.5">
          {isKo ? "GIS 레이어" : "GIS layers"}
        </span>
        {(Object.keys(LAYER_LABELS) as WaterMapLayerId[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => toggle(id)}
            className={cn(
              "px-2 py-0.5 rounded text-[10px] font-medium border transition-colors",
              layers[id]
                ? "bg-primary/20 text-primary border-primary/50"
                : "bg-secondary/30 text-muted-foreground border-border hover:text-foreground"
            )}
          >
            {isKo ? LAYER_LABELS[id].ko : LAYER_LABELS[id].en}
          </button>
        ))}
      </div>
    </div>
  )
}
