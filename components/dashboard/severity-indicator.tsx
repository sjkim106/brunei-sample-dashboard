"use client"

import { cn } from "@/lib/utils"
import type { Severity } from "@/types/dashboard"

interface SeverityIndicatorProps {
  severity: Severity
  size?: "sm" | "md" | "lg"
  pulse?: boolean
  className?: string
}

const sizeStyles = {
  sm: "h-2 w-2",
  md: "h-3 w-3",
  lg: "h-4 w-4",
}

const colorStyles: Record<Severity, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-amber-500",
  low: "bg-emerald-500",
}

export function SeverityIndicator({
  severity,
  size = "md",
  pulse = false,
  className,
}: SeverityIndicatorProps) {
  return (
    <span className={cn("relative inline-flex", className)}>
      <span
        className={cn(
          "rounded-full",
          sizeStyles[size],
          colorStyles[severity],
          pulse && severity === "critical" && "animate-pulse"
        )}
      />
      {pulse && severity === "critical" && (
        <span
          className={cn(
            "absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping",
            colorStyles[severity]
          )}
        />
      )}
    </span>
  )
}
