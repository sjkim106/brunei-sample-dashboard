"use client"

import { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface MonitoringTimelineGroupProps {
  timelinePanel: ReactNode
  monitoringPanel: ReactNode
  className?: string
}

export function MonitoringTimelineGroup({
  timelinePanel,
  monitoringPanel,
  className,
}: MonitoringTimelineGroupProps) {
  return (
    <section className={cn("grid lg:grid-cols-2 gap-4 lg:gap-6", className)}>
      <div>{timelinePanel}</div>
      <div>{monitoringPanel}</div>
    </section>
  )
}
