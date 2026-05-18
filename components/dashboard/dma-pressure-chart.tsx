"use client"

import { useMemo } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  getAggregatedTimeseries,
  getTimeseriesForDma,
} from "@/lib/sample-data"
import { useI18n } from "@/lib/i18n"

const chartConfig = {
  pressureBar: { label: "Pressure (bar)", color: "var(--chart-3)" },
  flowLps: { label: "Flow (L/s)", color: "var(--chart-1)" },
} satisfies ChartConfig

interface DmaPressureChartProps {
  dmaId: string | null
  hours?: number
  className?: string
  /** 이상 구간 시작 인덱스 (차트 데이터 기준) */
  anomalyStartIndex?: number | null
  baselineBar?: number
}

function formatAxisTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString("en-GB", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

export function DmaPressureChart({
  dmaId,
  hours = 48,
  className,
  anomalyStartIndex = null,
  baselineBar,
}: DmaPressureChartProps) {
  const { language } = useI18n()

  const { data, anomalyFromLabel, anomalyToLabel } = useMemo(() => {
    const points = dmaId
      ? getTimeseriesForDma(dmaId, hours)
      : getAggregatedTimeseries(hours)
    const mapped = points.map((p) => ({
      time: formatAxisTime(p.timestamp),
      pressureBar: Math.round(p.pressureBar * 100) / 100,
      flowLps: Math.round(p.flowLps * 10) / 10,
    }))
    let from: string | undefined
    let to: string | undefined
    if (
      anomalyStartIndex != null &&
      anomalyStartIndex >= 0 &&
      anomalyStartIndex < mapped.length
    ) {
      from = mapped[anomalyStartIndex]?.time
      to = mapped[mapped.length - 1]?.time
    }
    return { data: mapped, anomalyFromLabel: from, anomalyToLabel: to }
  }, [dmaId, hours, anomalyStartIndex])

  if (!data.length) {
    return (
      <p className="text-xs text-muted-foreground py-4 text-center">
        {language === "ko" ? "시계열 데이터 없음" : "No timeseries data"}
      </p>
    )
  }

  return (
    <ChartContainer
      config={chartConfig}
      className={className ?? "aspect-auto h-[160px] w-full min-h-[120px]"}
    >
      <AreaChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="time"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 9 }}
          interval="preserveStartEnd"
          minTickGap={40}
        />
        <YAxis
          yAxisId="pressure"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 9 }}
          domain={["auto", "auto"]}
          width={32}
        />
        <YAxis
          yAxisId="flow"
          orientation="right"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 9 }}
          domain={["auto", "auto"]}
          width={28}
        />
        {baselineBar != null && baselineBar > 0 && (
          <ReferenceLine
            yAxisId="pressure"
            y={baselineBar}
            stroke="var(--chart-2)"
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeOpacity={0.95}
            label={{
              value: language === "ko" ? "Baseline" : "Baseline",
              position: "insideTopRight",
              fontSize: 10,
              fontWeight: 600,
              fill: "var(--chart-2)",
            }}
          />
        )}
        {anomalyFromLabel && anomalyToLabel && (
          <ReferenceArea
            yAxisId="pressure"
            x1={anomalyFromLabel}
            x2={anomalyToLabel}
            fill="var(--destructive)"
            fillOpacity={0.12}
            strokeOpacity={0}
          />
        )}
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          yAxisId="pressure"
          type="monotone"
          dataKey="pressureBar"
          stroke="var(--color-pressureBar)"
          fill="var(--color-pressureBar)"
          fillOpacity={0.15}
          strokeWidth={2}
        />
        <Line
          yAxisId="flow"
          type="monotone"
          dataKey="flowLps"
          stroke="var(--color-flowLps)"
          strokeWidth={1.5}
          dot={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}
