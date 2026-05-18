import type { LeakageAlert, Sensor } from "@/types/dashboard"
import {
  dmaZones,
  getTimeseriesForDma,
  type DmaTimeseriesPoint,
} from "@/lib/sample-data"
import { getDmaThresholds } from "./config"
import type {
  PressureEvidence,
  PressureEvidenceCode,
  PressureVerdict,
  PressureVerdictLevel,
} from "./types"

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

function modelScoreFromAlert(alert?: LeakageAlert | null): number {
  if (!alert) return 0
  const cause = `${alert.estimatedCause} ${alert.estimatedCauseEn ?? ""}`.toLowerCase()
  let score = 0.25
  if (cause.includes("ai") || cause.includes("anomaly")) score += 0.35
  if (cause.includes("mnf") || cause.includes("acoustic")) score += 0.2
  if (alert.riskLevel === "critical") score += 0.35
  else if (alert.riskLevel === "high") score += 0.25
  else if (alert.riskLevel === "medium") score += 0.12
  return Math.min(0.98, score)
}

function evidenceLabel(code: PressureEvidenceCode): Pick<PressureEvidence, "labelKo" | "labelEn"> {
  const map: Record<PressureEvidenceCode, Pick<PressureEvidence, "labelKo" | "labelEn">> = {
    PRESSURE_SPIKE: { labelKo: "압력 급락", labelEn: "Pressure spike" },
    HEAD_OUT_OF_RANGE: { labelKo: "압력 범위 이탈", labelEn: "Out of range" },
    FLOW_ANOMALY: { labelKo: "유량 이상", labelEn: "Flow anomaly" },
    MODEL_LEAK_SCORE: { labelKo: "모델 누수 점수", labelEn: "Model leak score" },
    TEMPORAL_PERSISTENCE: { labelKo: "지속 이상", labelEn: "Persistent" },
  }
  return map[code]
}

type EvaluateInput = {
  dmaId: string
  dmaName: string
  pipeId?: string
  sensorIds: string[]
  alert?: LeakageAlert | null
}

function evaluateForDma(input: EvaluateInput): PressureVerdict {
  const { dmaId, dmaName, pipeId, sensorIds, alert } = input
  const thresholds = getDmaThresholds(dmaId)
  const series = getTimeseriesForDma(dmaId, 48)
  const modelScore = modelScoreFromAlert(alert)

  if (series.length < 4) {
    return emptyVerdict(dmaId, dmaName, pipeId, sensorIds, thresholds.spikeThreshold)
  }

  const baselineWindow = series.slice(0, Math.min(24, series.length - 4))
  const baselineBar = median(baselineWindow.map((p) => p.pressureBar))
  const latest = series[series.length - 1]!
  const currentBar = latest.pressureBar
  const dropRatio =
    baselineBar > 0 ? Math.max(0, (baselineBar - currentBar) / baselineBar) : 0
  const dropPercent = Math.round(dropRatio * 100)

  const evidence: PressureEvidence[] = []

  if (dropRatio >= thresholds.spikeThreshold) {
    evidence.push({
      code: "PRESSURE_SPIKE",
      ...evidenceLabel("PRESSURE_SPIKE"),
      detailKo: `baseline 대비 -${dropPercent}% (임계 ${Math.round(thresholds.spikeThreshold * 100)}%)`,
      detailEn: `-${dropPercent}% vs baseline (limit ${Math.round(thresholds.spikeThreshold * 100)}%)`,
    })
  }

  if (currentBar < thresholds.pMinBar || currentBar > thresholds.pMaxBar) {
    evidence.push({
      code: "HEAD_OUT_OF_RANGE",
      ...evidenceLabel("HEAD_OUT_OF_RANGE"),
      detailKo: `${currentBar.toFixed(2)} bar (${thresholds.pMinBar}–${thresholds.pMaxBar})`,
      detailEn: `${currentBar.toFixed(2)} bar (${thresholds.pMinBar}–${thresholds.pMaxBar})`,
    })
  }

  const avgMnf = median(series.slice(-12).map((p) => p.mnfLps))
  if (latest.flowLps > thresholds.qMaxLps || avgMnf > thresholds.qMaxLps * 0.2) {
    evidence.push({
      code: "FLOW_ANOMALY",
      ...evidenceLabel("FLOW_ANOMALY"),
      detailKo: `유량 ${latest.flowLps.toFixed(1)} L/s · MNF ${avgMnf.toFixed(1)}`,
      detailEn: `Flow ${latest.flowLps.toFixed(1)} L/s · MNF ${avgMnf.toFixed(1)}`,
    })
  }

  if (modelScore >= 0.45) {
    evidence.push({
      code: "MODEL_LEAK_SCORE",
      ...evidenceLabel("MODEL_LEAK_SCORE"),
      detailKo: `점수 ${Math.round(modelScore * 100)}%`,
      detailEn: `Score ${Math.round(modelScore * 100)}%`,
    })
  }

  const persistThreshold = baselineBar * (1 - thresholds.spikeThreshold * 0.85)
  const recent = series.slice(-6)
  const persistCount = recent.filter((p) => p.pressureBar < persistThreshold).length
  if (persistCount >= 4) {
    evidence.push({
      code: "TEMPORAL_PERSISTENCE",
      ...evidenceLabel("TEMPORAL_PERSISTENCE"),
      detailKo: `최근 6시간 중 ${persistCount}회`,
      detailEn: `${persistCount} of last 6 hours`,
    })
  }

  const flagCount = evidence.filter((e) => e.code !== "MODEL_LEAK_SCORE").length
  let level: PressureVerdictLevel = "normal"

  if (
    alert &&
    (alert.status === "responding" || alert.status === "on-scene") &&
    (flagCount >= 1 || modelScore >= 0.6)
  ) {
    level = "confirmed"
  } else if (flagCount >= 2 || (flagCount >= 1 && modelScore >= 0.55)) {
    level = "anomaly"
  } else if (flagCount >= 1 || modelScore >= 0.45) {
    level = "suspect"
  }

  const confidence = Math.min(
    99,
    Math.round(
      100 *
        Math.max(
          modelScore,
          dropRatio / thresholds.spikeThreshold,
          flagCount >= 2 ? 0.85 : flagCount >= 1 ? 0.55 : 0.15
        )
    )
  )

  const anomalyStartIndex = findAnomalyStartIndex(series, baselineBar, thresholds.spikeThreshold)

  const pipeLabel = pipeId ?? "—"
  const titles = buildTitles(level, pipeLabel, dmaName, confidence)

  return {
    level,
    confidence,
    ...titles,
    dmaId,
    dmaName,
    pipeId,
    sensorIds,
    baselineBar: Math.round(baselineBar * 100) / 100,
    currentBar: Math.round(currentBar * 100) / 100,
    dropPercent,
    spikeThreshold: thresholds.spikeThreshold,
    modelScore,
    evidence,
    anomalyStartIndex,
    seriesLength: series.length,
  }
}

function findAnomalyStartIndex(
  series: DmaTimeseriesPoint[],
  baselineBar: number,
  spikeThreshold: number
): number | null {
  const cut = baselineBar * (1 - spikeThreshold * 0.7)
  for (let i = 0; i < series.length; i++) {
    if (series[i]!.pressureBar < cut) return i
  }
  return null
}

function buildTitles(
  level: PressureVerdictLevel,
  pipeId: string,
  dmaName: string,
  confidence: number
) {
  const conf = `${confidence}%`
  switch (level) {
    case "confirmed":
      return {
        titleKo: `확인됨 · 배관 ${pipeId}`,
        titleEn: `Confirmed · Pipe ${pipeId}`,
        subtitleKo: `${dmaName} · 신뢰도 ${conf}`,
        subtitleEn: `${dmaName} · Confidence ${conf}`,
      }
    case "anomaly":
      return {
        titleKo: `이상 · 배관 ${pipeId}`,
        titleEn: `Anomaly · Pipe ${pipeId}`,
        subtitleKo: `${dmaName} · 누수 의심 ${conf}`,
        subtitleEn: `${dmaName} · Leak suspected ${conf}`,
      }
    case "suspect":
      return {
        titleKo: `의심 · ${dmaName}`,
        titleEn: `Suspect · ${dmaName}`,
        subtitleKo: `추가 관측 권장 · ${conf}`,
        subtitleEn: `Monitor closely · ${conf}`,
      }
    default:
      return {
        titleKo: `정상 · ${dmaName}`,
        titleEn: `Normal · ${dmaName}`,
        subtitleKo: `임계값 이내 · ${conf}`,
        subtitleEn: `Within thresholds · ${conf}`,
      }
  }
}

function emptyVerdict(
  dmaId: string,
  dmaName: string,
  pipeId: string | undefined,
  sensorIds: string[],
  spikeThreshold: number
): PressureVerdict {
  return {
    level: "normal",
    confidence: 0,
    titleKo: `데이터 부족 · ${dmaName}`,
    titleEn: `Insufficient data · ${dmaName}`,
    subtitleKo: "시계열 없음",
    subtitleEn: "No timeseries",
    dmaId,
    dmaName,
    pipeId,
    sensorIds,
    baselineBar: 0,
    currentBar: 0,
    dropPercent: 0,
    spikeThreshold,
    modelScore: 0,
    evidence: [],
    anomalyStartIndex: null,
    seriesLength: 0,
  }
}

export function evaluatePressureVerdictForAlert(
  alert: LeakageAlert,
  sensors: Sensor[]
): PressureVerdict {
  const dmaId = alert.dmaId ?? alert.district
  const dma = dmaZones.find((d) => d.id === dmaId || d.name === alert.district)
  const sensorIds = sensors.map((s) => s.sensorId).slice(0, 3)

  return evaluateForDma({
    dmaId: dma?.id ?? dmaId,
    dmaName: dma?.name ?? alert.district,
    pipeId: alert.pipelineId,
    sensorIds: sensorIds.length ? sensorIds : ["—"],
    alert,
  })
}

export function evaluateNetworkPressureVerdict(): PressureVerdict {
  let best: PressureVerdict | null = null

  for (const dma of dmaZones) {
    const v = evaluateForDma({
      dmaId: dma.id,
      dmaName: dma.name,
      sensorIds: [],
    })
    if (
      !best ||
      verdictRank(v.level) > verdictRank(best.level) ||
      (v.level === best.level && v.confidence > best.confidence)
    ) {
      best = v
    }
  }

  return (
    best ??
    emptyVerdict("ALL", "Network", undefined, [], getDmaThresholds("DMA-D1").spikeThreshold)
  )
}

function verdictRank(level: PressureVerdictLevel): number {
  return { normal: 0, suspect: 1, anomaly: 2, confirmed: 3 }[level]
}

export function evaluatePressureVerdict(
  alert: LeakageAlert | null,
  sensors: Sensor[]
): PressureVerdict {
  if (alert) return evaluatePressureVerdictForAlert(alert, sensors)
  return evaluateNetworkPressureVerdict()
}
