"use client"

import { ReactNode } from "react"
import { ChevronRight, Maximize2, ArrowLeft, TrendingUp, TrendingDown, Minus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n"

// ---- PanelExpandButton ----
interface PanelExpandButtonProps {
  onClick: () => void
  className?: string
}
export function PanelExpandButton({ onClick, className }: PanelExpandButtonProps) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn("h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-accent", className)}
      onClick={onClick}
      title="상세 페이지 열기"
    >
      <Maximize2 className="h-4 w-4" />
    </Button>
  )
}

// ---- PanelHeader ----
interface PanelHeaderProps {
  title: string
  subtitle?: string
  extra?: ReactNode
  onExpand?: () => void
  className?: string
}
export function PanelHeader({ title, subtitle, extra, onExpand, className }: PanelHeaderProps) {
  return (
    <div className={cn("flex items-center justify-between px-4 py-3 border-b border-border bg-card/80", className)}>
      <div className="flex items-center gap-3">
        <div>
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
        {extra}
      </div>
      <div className="flex items-center gap-1">
        {onExpand && <PanelExpandButton onClick={onExpand} />}
      </div>
    </div>
  )
}

// ---- BreadcrumbNav ----
interface BreadcrumbItem {
  label: string
  onClick?: () => void
}
interface BreadcrumbNavProps {
  items: BreadcrumbItem[]
}
export function BreadcrumbNav({ items }: BreadcrumbNavProps) {
  return (
    <nav className="flex items-center gap-1 text-xs text-muted-foreground">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3 w-3" />}
          {item.onClick ? (
            <button
              onClick={item.onClick}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </div>
      ))}
    </nav>
  )
}

// ---- BackToDashboardButton ----
interface BackToDashboardButtonProps {
  onClick: () => void
  label?: string
}
export function BackToDashboardButton({ onClick, label }: BackToDashboardButtonProps) {
  const { t } = useI18n()
  const displayLabel = label ?? t("common.backToDashboard")

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className="gap-2 border-border text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {displayLabel}
    </Button>
  )
}

// ---- DetailPageLayout ----
interface DetailPageLayoutProps {
  breadcrumbs: BreadcrumbItem[]
  title: string
  subtitle?: string
  onBack: () => void
  headerActions?: ReactNode
  children: ReactNode
}
export function DetailPageLayout({
  breadcrumbs,
  title,
  subtitle,
  onBack,
  headerActions,
  children,
}: DetailPageLayoutProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top bar */}
      <div className="border-b border-border bg-card/80 px-6 py-3 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-4">
          <BackToDashboardButton onClick={onBack} />
          <BreadcrumbNav items={breadcrumbs} />
        </div>
        {headerActions && <div className="flex items-center gap-2">{headerActions}</div>}
      </div>
      {/* Page title */}
      <div className="px-6 py-4 border-b border-border bg-card/40 shrink-0">
        <h1 className="text-lg font-semibold text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {/* Content */}
      <div className="flex-1 overflow-auto p-6">{children}</div>
    </div>
  )
}

// ---- DetailKpiCard ----
interface DetailKpiCardProps {
  label: string
  value: string | number
  trend?: "up" | "down" | "stable"
  trendValue?: string
  icon?: ReactNode
  highlight?: boolean
  className?: string
}
export function DetailKpiCard({ label, value, trend, trendValue, icon, highlight, className }: DetailKpiCardProps) {
  return (
    <div className={cn(
      "rounded-lg border border-border bg-card/60 px-4 py-3 flex flex-col gap-2",
      highlight && "border-destructive/40 bg-destructive/5",
      className
    )}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{label}</span>
        {icon && <span className="text-muted-foreground">{icon}</span>}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-2xl font-bold text-foreground tabular-nums">{value}</span>
        {trend && trendValue && (
          <span className={cn("flex items-center gap-0.5 text-xs mb-0.5", {
            "text-destructive": trend === "up",
            "text-emerald-400": trend === "down",
            "text-muted-foreground": trend === "stable",
          })}>
            {trend === "up" && <TrendingUp className="h-3 w-3" />}
            {trend === "down" && <TrendingDown className="h-3 w-3" />}
            {trend === "stable" && <Minus className="h-3 w-3" />}
            {trendValue}
          </span>
        )}
      </div>
    </div>
  )
}

// ---- DetailDataTable ----
interface ColDef<T> {
  key: string
  header: string
  width?: string
  render?: (item: T) => ReactNode
}
interface DetailDataTableProps<T> {
  columns: ColDef<T>[]
  data: T[]
  selectedId?: string
  onSelect?: (item: T) => void
  getKey: (item: T) => string
  emptyMessage?: string
}
export function DetailDataTable<T>({
  columns,
  data,
  selectedId,
  onSelect,
  getKey,
  emptyMessage = "데이터 없음",
}: DetailDataTableProps<T>) {
  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-card/80">
            {columns.map((col) => (
              <th
                key={col.key}
                className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground"
                style={col.width ? { width: col.width } : undefined}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-6 text-center text-muted-foreground text-xs">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((item) => {
              const key = getKey(item)
              const isSelected = key === selectedId
              return (
                <tr
                  key={key}
                  onClick={() => onSelect?.(item)}
                  className={cn(
                    "border-b border-border/50 transition-colors",
                    onSelect && "cursor-pointer hover:bg-accent/30",
                    isSelected && "bg-primary/10 hover:bg-primary/15"
                  )}
                >
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-2.5">
                      {col.render
                        ? col.render(item)
                        : (item as Record<string, unknown>)[col.key] !== undefined
                          ? String((item as Record<string, unknown>)[col.key])
                          : "-"}
                    </td>
                  ))}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}

// ---- DetailTimeline ----
interface TimelineItem {
  id: string
  time: string
  title: string
  type: "alert" | "critical" | "dispatch" | "update" | "arrival" | "resolved"
  note?: string
  isLatest?: boolean
}
interface DetailTimelineProps {
  items: TimelineItem[]
}
const typeColors: Record<string, string> = {
  critical: "bg-destructive text-destructive-foreground",
  alert: "bg-amber-500 text-white",
  dispatch: "bg-blue-500 text-white",
  update: "bg-muted text-muted-foreground",
  arrival: "bg-emerald-500 text-white",
  resolved: "bg-emerald-600 text-white",
}
export function DetailTimeline({ items }: DetailTimelineProps) {
  return (
    <div className="space-y-0">
      {items.map((item, i) => (
        <div key={item.id} className="flex gap-3 relative">
          {i < items.length - 1 && (
            <div className="absolute left-[19px] top-6 bottom-0 w-px bg-border" />
          )}
          <div className={cn("mt-1 h-5 w-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 z-10", typeColors[item.type] || typeColors.update)}>
            {item.type === "critical" ? "!" : item.type === "dispatch" ? "→" : item.type === "arrival" ? "✓" : "●"}
          </div>
          <div className="pb-4 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-muted-foreground shrink-0">{item.time}</span>
              <span className={cn("text-sm font-medium", item.isLatest && "text-primary")}>{item.title}</span>
              {item.isLatest && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/20 text-primary font-medium shrink-0">최신</span>
              )}
            </div>
            {item.note && <p className="text-xs text-muted-foreground mt-0.5 ml-0">{item.note}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---- DetailInsightPanel ----
interface InsightItem {
  label: string
  value: string
  variant?: "normal" | "warning" | "critical"
}
interface DetailInsightPanelProps {
  title: string
  insights: InsightItem[]
  summary?: string
}
export function DetailInsightPanel({ title, insights, summary }: DetailInsightPanelProps) {
  return (
    <div className="rounded-lg border border-border bg-card/60 p-4 space-y-3">
      <h4 className="text-sm font-medium text-foreground">{title}</h4>
      {summary && <p className="text-xs text-muted-foreground leading-relaxed">{summary}</p>}
      <div className="space-y-2">
        {insights.map((insight, i) => (
          <div key={i} className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{insight.label}</span>
            <span className={cn("text-xs font-medium", {
              "text-destructive": insight.variant === "critical",
              "text-amber-400": insight.variant === "warning",
              "text-emerald-400": insight.variant === "normal",
              "text-foreground": !insight.variant,
            })}>
              {insight.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---- RelatedActionsPanel ----
interface ActionItem {
  label: string
  icon?: ReactNode
  variant?: "default" | "destructive" | "outline"
  onClick?: () => void
}
interface RelatedActionsPanelProps {
  title?: string
  actions: ActionItem[]
}
export function RelatedActionsPanel({ title, actions }: RelatedActionsPanelProps) {
  const { t } = useI18n()
  const panelTitle = title ?? t("common.immediateActions")

  return (
    <div className="rounded-lg border border-border bg-card/60 p-4 space-y-3">
      <h4 className="text-sm font-medium text-foreground">{panelTitle}</h4>
      <div className="flex flex-col gap-2">
        {actions.map((action, i) => {
          const isDestructive = action.variant === "destructive"
          return (
            <Button
              key={i}
              variant={isDestructive ? "outline" : (action.variant ?? "outline")}
              size="sm"
              className={cn(
                "w-full justify-start gap-2 text-xs",
                isDestructive &&
                  "border-destructive/50 bg-destructive/5 text-destructive hover:bg-destructive/15 hover:text-destructive [&_svg]:text-destructive",
                !isDestructive &&
                  (!action.variant || action.variant === "outline") &&
                  "border-border text-muted-foreground hover:text-foreground",
              )}
              onClick={action.onClick}
            >
              {action.icon}
              {action.label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
