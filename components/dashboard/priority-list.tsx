"use client"

import { cn } from "@/lib/utils"
import { StatusBadge } from "./status-badge"
import { SeverityIndicator } from "./severity-indicator"
import type { Severity, Status } from "@/types/dashboard"

interface PriorityItem {
  id: string
  title?: string
  severity: Severity
  location: string
  time: string
  status: Status
  cause?: string
}

interface PriorityListProps {
  items: PriorityItem[]
  type?: "incident" | "leakage"
  className?: string
}

export function PriorityList({ items, type = "incident", className }: PriorityListProps) {
  return (
    <div className={cn("space-y-3", className)}>
      {items.map((item) => (
        <div
          key={item.id}
          className="rounded-lg border border-border bg-secondary/30 p-3 hover:bg-secondary/50 transition-colors cursor-pointer"
        >
          <div className="flex items-start gap-3">
            <SeverityIndicator severity={item.severity} pulse={item.severity === "critical"} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-sm font-medium text-foreground truncate">
                  {type === "incident" ? item.title : item.location}
                </span>
                <StatusBadge severity={item.severity} />
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{item.location}</span>
                <span>•</span>
                <span>{item.time}</span>
              </div>
              {type === "leakage" && item.cause && (
                <p className="text-xs text-muted-foreground mt-1">{item.cause}</p>
              )}
              <div className="mt-2">
                <StatusBadge status={item.status} />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
