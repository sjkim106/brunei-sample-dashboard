"use client"

import { cn } from "@/lib/utils"
import { TrendingUp, TrendingDown, Minus } from "lucide-react"
import type { KpiData } from "@/types/dashboard"

interface KpiCardProps extends KpiData {
  className?: string
}

export function KpiCard({ label, value, trend, trendValue, className }: KpiCardProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card/50 p-4",
        className
      )}
    >
      <p className="text-sm text-muted-foreground mb-1">{label}</p>
      <div className="flex items-end justify-between">
        <p className="text-2xl font-semibold text-foreground">{value}</p>
        {trend && trendValue && (
          <div
            className={cn(
              "flex items-center gap-1 text-xs",
              trend === "up" && "text-emerald-400",
              trend === "down" && "text-red-400",
              trend === "stable" && "text-muted-foreground"
            )}
          >
            {trend === "up" && <TrendingUp className="h-3 w-3" />}
            {trend === "down" && <TrendingDown className="h-3 w-3" />}
            {trend === "stable" && <Minus className="h-3 w-3" />}
            <span>{trendValue}</span>
          </div>
        )}
      </div>
    </div>
  )
}
