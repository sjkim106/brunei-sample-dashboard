import type { LeakageAlert } from "@/types/dashboard"
import type { PressureVerdict, PressureVerdictLevel } from "@/lib/pressure-anomaly"
import { pickLocalized, type Language } from "@/lib/i18n"

export type WaterBannerSeverity = "warning" | "critical" | "emergency"

function verdictToSeverity(level: PressureVerdictLevel): WaterBannerSeverity {
  if (level === "confirmed" || level === "anomaly") return "critical"
  if (level === "suspect") return "warning"
  return "warning"
}

export function getWaterBannerContent(
  language: Language,
  verdict: PressureVerdict,
  options: {
    hasSelection: boolean
    selectedAlert: LeakageAlert | null
    totalAlerts: number
    criticalAlertCount: number
  }
): { severity: WaterBannerSeverity; title: string; message: string } {
  const severity = verdictToSeverity(verdict.level)
  const evidenceLine = verdict.evidence
    .slice(0, 3)
    .map((e) => pickLocalized(language, e.labelKo, e.labelEn))
    .join(" · ")

  const confidenceLine =
    language === "ko"
      ? `이상 판정 신뢰도 ${verdict.confidence}%`
      : `Anomaly confidence ${verdict.confidence}%`

  if (options.hasSelection && options.selectedAlert) {
    const alert = options.selectedAlert
    const cause = pickLocalized(
      language,
      alert.estimatedCause,
      alert.estimatedCauseEn ?? alert.estimatedCause
    )
    return {
      severity: verdict.level === "confirmed" ? "critical" : severity,
      title: pickLocalized(language, verdict.titleKo, verdict.titleEn),
      message: [alert.id, cause, evidenceLine, confidenceLine].filter(Boolean).join(" · "),
    }
  }

  const networkLine =
    language === "ko"
      ? `활성 경보 ${options.totalAlerts}건 (위험 ${options.criticalAlertCount})`
      : `${options.totalAlerts} active alerts (${options.criticalAlertCount} critical)`

  return {
    severity,
    title: pickLocalized(language, verdict.titleKo, verdict.titleEn),
    message: [
      pickLocalized(language, verdict.subtitleKo, verdict.subtitleEn),
      evidenceLine,
      networkLine,
    ]
      .filter(Boolean)
      .join(" · "),
  }
}
