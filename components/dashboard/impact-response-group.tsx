"use client"

import { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface ImpactResponseGroupProps {
  impactPanel: ReactNode
  responsePanel: ReactNode
  className?: string
}

export function ImpactResponseGroup({
  impactPanel,
  responsePanel,
  className,
}: ImpactResponseGroupProps) {
  return (
    <section className={cn("grid lg:grid-cols-2 gap-4 lg:gap-6", className)}>
      <div>{impactPanel}</div>
      <div>{responsePanel}</div>
    </section>
  )
}
