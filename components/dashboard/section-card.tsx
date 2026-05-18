"use client"

import { cn } from "@/lib/utils"
import type { PanelHelpId } from "@/lib/panel-help"
import { PanelHelpButton } from "./panel-help-button"

interface SectionCardProps {
  title: string
  children: React.ReactNode
  className?: string
  titleIcon?: React.ReactNode
  headerAction?: React.ReactNode
  headerExtra?: React.ReactNode
  helpId?: PanelHelpId
}

export function SectionCard({
  title,
  children,
  className,
  titleIcon,
  headerAction,
  headerExtra,
  helpId,
}: SectionCardProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card/50 overflow-hidden",
        className
      )}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/80">
        <div className="flex items-center gap-3">
          {titleIcon}
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          {headerExtra}
        </div>
        {(helpId || headerAction) && (
          <div className="flex items-center gap-0.5 shrink-0">
            {helpId ? <PanelHelpButton panelId={helpId} /> : null}
            {headerAction}
          </div>
        )}
      </div>
      <div className="p-4">{children}</div>
    </div>
  )
}
