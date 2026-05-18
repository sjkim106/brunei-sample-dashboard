"use client"

import { AlertTriangle, Radio, X } from "lucide-react"
import { useState } from "react"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

type BannerSeverity = "warning" | "critical" | "emergency"

interface EmergencyStatusBannerProps {
  severity: BannerSeverity
  title: string
  message: string
  timestamp: string
  dismissible?: boolean
  onDismiss?: () => void
}

const severityStyles: Record<BannerSeverity, string> = {
  warning: "bg-amber-900/30 border-amber-600/50 text-amber-200",
  critical: "bg-orange-900/30 border-orange-600/50 text-orange-200",
  emergency: "bg-red-900/30 border-red-600/50 text-red-200",
}

const iconStyles: Record<BannerSeverity, string> = {
  warning: "text-amber-400",
  critical: "text-orange-400",
  emergency: "text-red-400",
}

export function EmergencyStatusBanner({
  severity,
  title,
  message,
  timestamp,
  dismissible = false,
  onDismiss,
}: EmergencyStatusBannerProps) {
  const [isVisible, setIsVisible] = useState(true)

  if (!isVisible) return null

  const handleDismiss = () => {
    setIsVisible(false)
    onDismiss?.()
  }

  return (
    <div
      className={cn(
        "relative flex items-start gap-3 p-3 rounded-lg border",
        severityStyles[severity]
      )}
    >
      <div className={cn("flex-shrink-0 mt-0.5", iconStyles[severity])}>
        {severity === "emergency" ? (
          <Radio className="h-5 w-5 status-pulse" />
        ) : (
          <AlertTriangle className="h-5 w-5" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold text-sm">{title}</span>
          {severity === "emergency" && (
            <span className="px-1.5 py-0.5 text-xs font-medium bg-red-600/30 rounded uppercase tracking-wide">
              LIVE
            </span>
          )}
        </div>
        <p className="text-sm opacity-90">{message}</p>
        <span className="text-xs opacity-60 mt-1 block">{timestamp}</span>
      </div>
      {dismissible && (
        <button
          onClick={handleDismiss}
          className="flex-shrink-0 p-1 hover:bg-white/10 rounded transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
