"use client"

import { useI18n } from "@/lib/i18n"
import type { ChoroplethMode } from "@/lib/sample-data/map-layers"

interface DmaChoroplethLegendProps {
  mode?: ChoroplethMode
}

export function DmaChoroplethLegend({ mode = "nrw" }: DmaChoroplethLegendProps) {
  const { language } = useI18n()
  const isKo = language === "ko"

  const items =
    mode === "risk"
      ? [
          { color: "rgba(34, 197, 94, 0.4)", label: isKo ? "LOW" : "LOW" },
          { color: "rgba(249, 115, 22, 0.45)", label: isKo ? "MEDIUM" : "MEDIUM" },
          { color: "rgba(239, 68, 68, 0.5)", label: isKo ? "HIGH" : "HIGH" },
        ]
      : [
          { color: "rgba(34, 197, 94, 0.35)", label: isKo ? "NRW 낮음" : "Low NRW" },
          { color: "rgba(249, 115, 22, 0.4)", label: isKo ? "NRW 중간" : "Medium NRW" },
          { color: "rgba(239, 68, 68, 0.45)", label: isKo ? "NRW 높음" : "High NRW" },
        ]

  return (
    <div className="absolute bottom-2 right-2 z-[400] rounded-md border border-border/60 bg-card/90 px-2.5 py-2 backdrop-blur-sm pointer-events-none">
      <p className="text-[10px] font-medium text-muted-foreground mb-1.5">
        {mode === "risk"
          ? isKo
            ? "DMA 구역 (위험도)"
            : "DMA zones (risk)"
          : isKo
            ? "DMA 구역 (NRW%)"
            : "DMA zones (NRW%)"}
      </p>
      <div className="flex flex-col gap-1">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-2 text-[10px]">
            <span
              className="h-3 w-5 rounded-sm border border-white/20"
              style={{ backgroundColor: item.color }}
            />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
