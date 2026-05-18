"use client"

import { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface SituationSummaryGroupProps {
  kpis: ReactNode
  summaryBanner: ReactNode
  statusIndicator?: ReactNode
  className?: string
}

export function SituationSummaryGroup({
  kpis,
  summaryBanner,
  statusIndicator,
  className,
}: SituationSummaryGroupProps) {
  return (
    <section className={cn("space-y-3 lg:space-y-4", className)}>
      <div>{kpis}</div>
      <div className="space-y-2">
        {summaryBanner}
        {statusIndicator}
      </div>
    </section>
  )
}
