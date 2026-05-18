"use client"

import { Activity, Gauge, AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { pickLocalized, useI18n } from "@/lib/i18n"
import type { PressureVerdict, PressureVerdictLevel } from "@/lib/pressure-anomaly"
import { DmaPressureChart } from "./dma-pressure-chart"
import type { LeakageAlert } from "@/types/dashboard"
import type { PipeLine } from "@/types/dashboard"

const LEVEL_STYLES: Record<
  PressureVerdictLevel,
  { border: string; bg: string; text: string; icon: typeof Activity }
> = {
  normal: {
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
    text: "text-emerald-300",
    icon: CheckCircle2,
  },
  suspect: {
    border: "border-amber-500/30",
    bg: "bg-amber-500/10",
    text: "text-amber-300",
    icon: HelpCircle,
  },
  anomaly: {
    border: "border-red-500/30",
    bg: "bg-red-500/10",
    text: "text-red-300",
    icon: AlertTriangle,
  },
  confirmed: {
    border: "border-red-500/40",
    bg: "bg-red-500/15",
    text: "text-red-200",
    icon: Activity,
  },
}

const LEVEL_BADGE: Record<PressureVerdictLevel, { ko: string; en: string }> = {
  normal: { ko: "정상", en: "NORMAL" },
  suspect: { ko: "의심", en: "SUSPECT" },
  anomaly: { ko: "이상", en: "ANOMALY" },
  confirmed: { ko: "확인", en: "CONFIRMED" },
}

interface PressureAnalysisPanelProps {
  verdict: PressureVerdict
  dmaIdForChart: string | null
  hasSelection: boolean
  selectedAlert?: LeakageAlert | null
  pipeline?: PipeLine
  className?: string
}

export function PressureAnalysisPanel({
  verdict,
  dmaIdForChart,
  hasSelection,
  selectedAlert,
  pipeline,
  className,
}: PressureAnalysisPanelProps) {
  const { language } = useI18n()
  const isKo = language === "ko"
  const style = LEVEL_STYLES[verdict.level]
  const Icon = style.icon
  const badge = LEVEL_BADGE[verdict.level]

  return (
    <div className={cn("space-y-3", className)}>
      {/* Verdict card */}
      <div
        className={cn(
          "rounded-lg border p-3",
          style.border,
          style.bg
        )}
      >
        <div className="flex items-start gap-3">
          <Icon className={cn("h-8 w-8 shrink-0", style.text)} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "text-[10px] font-bold tracking-wider px-1.5 py-0.5 rounded border",
                  style.border,
                  style.text
                )}
              >
                {isKo ? badge.ko : badge.en}
              </span>
              <span className={cn("text-sm font-semibold truncate", style.text)}>
                {pickLocalized(language, verdict.titleKo, verdict.titleEn)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {pickLocalized(language, verdict.subtitleKo, verdict.subtitleEn)}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className={cn("text-lg font-mono font-bold tabular-nums", style.text)}>
              {verdict.confidence}%
            </div>
            <div className="text-[10px] text-muted-foreground">
              {isKo ? "신뢰도" : "Confidence"}
            </div>
          </div>
        </div>

        {/* Evidence chips */}
        {verdict.evidence.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-border/50">
            {verdict.evidence.map((ev) => (
              <span
                key={ev.code}
                title={pickLocalized(language, ev.detailKo ?? "", ev.detailEn ?? "")}
                className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-full bg-background/60 border border-border text-muted-foreground"
              >
                <span className="font-mono text-[9px] opacity-70">{ev.code.replace(/_/g, " ")}</span>
                <span>{pickLocalized(language, ev.labelKo, ev.labelEn)}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Compact metrics */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-md bg-secondary/30 px-2 py-2">
          <div className="text-[10px] text-muted-foreground">{isKo ? "Baseline" : "Baseline"}</div>
          <div className="text-sm font-mono font-medium">{verdict.baselineBar}</div>
          <div className="text-[9px] text-muted-foreground">bar</div>
        </div>
        <div className="rounded-md bg-secondary/30 px-2 py-2">
          <div className="text-[10px] text-muted-foreground">{isKo ? "현재" : "Current"}</div>
          <div
            className={cn(
              "text-sm font-mono font-semibold",
              verdict.dropPercent > 0 ? "text-red-400" : "text-foreground"
            )}
          >
            {verdict.currentBar}
          </div>
          <div className="text-[9px] text-muted-foreground">bar</div>
        </div>
        <div className="rounded-md bg-secondary/30 px-2 py-2">
          <div className="text-[10px] text-muted-foreground">{isKo ? "하락" : "Drop"}</div>
          <div
            className={cn(
              "text-sm font-mono font-semibold",
              verdict.dropPercent >= Math.round(verdict.spikeThreshold * 100)
                ? "text-amber-400"
                : "text-foreground"
            )}
          >
            {verdict.dropPercent > 0 ? `-${verdict.dropPercent}` : "0"}%
          </div>
          <div className="text-[9px] text-muted-foreground">
            / {Math.round(verdict.spikeThreshold * 100)}%
          </div>
        </div>
      </div>

      {verdict.sensorIds.length > 0 && verdict.sensorIds[0] !== "—" && (
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <Gauge className="h-3 w-3" />
          <span>
            {isKo ? "관측 노드: " : "Nodes: "}
            <span className="font-mono text-foreground/80">{verdict.sensorIds.join(", ")}</span>
          </span>
        </div>
      )}

      <DmaPressureChart
        dmaId={dmaIdForChart}
        anomalyStartIndex={verdict.anomalyStartIndex}
        baselineBar={verdict.baselineBar}
        className="aspect-auto h-[140px] w-full min-h-[120px]"
      />

      {hasSelection && pipeline && (
        <div className="text-xs p-2 rounded bg-secondary/40 border border-border">
          <span className="text-muted-foreground">
            {isKo ? "연결 배관: " : "Pipeline: "}
          </span>
          <span className="font-mono">{pipeline.id}</span>
          {selectedAlert && (
            <>
              <span className="mx-1">·</span>
              <span className="text-muted-foreground">
                {isKo ? "모델 " : "Model "}
                {Math.round(verdict.modelScore * 100)}%
              </span>
            </>
          )}
        </div>
      )}
    </div>
  )
}
