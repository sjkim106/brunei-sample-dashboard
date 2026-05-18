"use client"

import { ReactNode } from "react"
import { SectionCard } from "./section-card"

interface ContextRow {
  label: string
  value: ReactNode
}

interface ContextualStatusPanelProps {
  title: string
  rows: ContextRow[]
  actions?: ReactNode
  className?: string
}

export function ContextualStatusPanel({
  title,
  rows,
  actions,
  className,
}: ContextualStatusPanelProps) {
  return (
    <SectionCard title={title} className={className}>
      <div className="space-y-3">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border/50 pb-2 last:border-0 last:pb-0">
            <span className="text-xs text-muted-foreground">{row.label}</span>
            <span className="text-sm font-medium text-right">{row.value}</span>
          </div>
        ))}
        {actions}
      </div>
    </SectionCard>
  )
}
