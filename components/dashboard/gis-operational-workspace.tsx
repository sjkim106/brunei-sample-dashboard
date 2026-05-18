"use client"

import { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface GISOperationalWorkspaceProps {
  mapPanel: ReactNode
  contextualPanel: ReactNode
  className?: string
}

export function GISOperationalWorkspace({
  mapPanel,
  contextualPanel,
  className,
}: GISOperationalWorkspaceProps) {
  return (
    <section className={cn("grid lg:grid-cols-12 gap-4 lg:gap-6", className)}>
      <div className="lg:col-span-8">{mapPanel}</div>
      <div className="lg:col-span-4">{contextualPanel}</div>
    </section>
  )
}
