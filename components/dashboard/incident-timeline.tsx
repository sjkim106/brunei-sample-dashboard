"use client"

import { cn } from "@/lib/utils"
import { pickLocalized, useI18n } from "@/lib/i18n"
import { 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Radio, 
  Truck,
  MapPin,
  AlertCircle
} from "lucide-react"

export interface TimelineEvent {
  id: string
  time: string
  title: string
  titleEn?: string
  description?: string
  descriptionEn?: string
  alertId?: string
  type: "alert" | "dispatch" | "arrival" | "update" | "resolved" | "critical"
  isLatest?: boolean
}

interface IncidentTimelineProps {
  events: TimelineEvent[]
  maxItems?: number
  title?: string
}

const eventIcons: Record<TimelineEvent["type"], React.ReactNode> = {
  alert: <AlertTriangle className="h-3.5 w-3.5" />,
  dispatch: <Truck className="h-3.5 w-3.5" />,
  arrival: <MapPin className="h-3.5 w-3.5" />,
  update: <AlertCircle className="h-3.5 w-3.5" />,
  resolved: <CheckCircle2 className="h-3.5 w-3.5" />,
  critical: <Radio className="h-3.5 w-3.5" />,
}

const eventColors: Record<TimelineEvent["type"], string> = {
  alert: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  dispatch: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  arrival: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  update: "bg-slate-500/20 text-slate-400 border-slate-500/30",
  resolved: "bg-green-500/20 text-green-400 border-green-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
}

const lineColors: Record<TimelineEvent["type"], string> = {
  alert: "bg-amber-500/50",
  dispatch: "bg-blue-500/50",
  arrival: "bg-emerald-500/50",
  update: "bg-slate-500/50",
  resolved: "bg-green-500/50",
  critical: "bg-red-500/50",
}

export function IncidentTimeline({ events, maxItems = 6, title }: IncidentTimelineProps) {
  const { language } = useI18n()
  const displayEvents = events.slice(0, maxItems)

  return (
    <div className="space-y-1">
      {title && (
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
          {title}
        </h4>
      )}
      <div className="relative">
        {displayEvents.map((event, index) => (
          <div key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
            {/* Vertical line */}
            {index < displayEvents.length - 1 && (
              <div 
                className={cn(
                  "absolute left-[11px] top-6 w-0.5 h-[calc(100%-12px)]",
                  lineColors[event.type]
                )}
              />
            )}
            
            {/* Icon */}
            <div
              className={cn(
                "relative z-10 flex items-center justify-center w-6 h-6 rounded-full border",
                eventColors[event.type],
                event.isLatest && "status-pulse"
              )}
            >
              {eventIcons[event.type]}
            </div>
            
            {/* Content */}
            <div className="flex-1 min-w-0 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground truncate">
                  {pickLocalized(language, event.title, event.titleEn)}
                </span>
                <span className="text-xs text-muted-foreground flex-shrink-0">
                  {event.time}
                </span>
              </div>
              {(event.description || event.descriptionEn) && (
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                  {pickLocalized(language, event.description ?? "", event.descriptionEn)}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
