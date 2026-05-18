"use client"

import { cn } from "@/lib/utils"
import { pickLocalized, useI18n } from "@/lib/i18n"
import { CheckCircle2, Circle, Clock, Loader2 } from "lucide-react"

type StepStatus = "completed" | "current" | "pending"

export interface WorkflowStep {
  id: string
  label: string
  labelEn?: string
  status: StepStatus
  time?: string
  assignee?: string
}

interface ResponseWorkflowTrackerProps {
  title: string
  steps: WorkflowStep[]
  compact?: boolean
}

const stepIcons: Record<StepStatus, React.ReactNode> = {
  completed: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
  current: <Loader2 className="h-4 w-4 text-primary animate-spin" />,
  pending: <Circle className="h-4 w-4 text-muted-foreground/50" />,
}

export function ResponseWorkflowTracker({
  title,
  steps,
  compact = false,
}: ResponseWorkflowTrackerProps) {
  const { language } = useI18n()
  const completedSteps = steps.filter((s) => s.status === "completed").length
  const progress = (completedSteps / steps.length) * 100

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">
          {completedSteps}/{steps.length} complete
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Steps */}
      <div className={cn("space-y-2", compact && "space-y-1")}>
        {steps.map((step, index) => (
          <div
            key={step.id}
            className={cn(
              "flex items-center gap-3",
              compact ? "py-1" : "py-1.5"
            )}
          >
            <div className="flex-shrink-0">{stepIcons[step.status]}</div>
            <div className="flex-1 min-w-0">
              <span
                className={cn(
                  "text-sm",
                  step.status === "completed" && "text-muted-foreground line-through",
                  step.status === "current" && "text-foreground font-medium",
                  step.status === "pending" && "text-muted-foreground"
                )}
              >
                {pickLocalized(language, step.label, step.labelEn)}
              </span>
            </div>
            {step.time && (
              <span className="text-xs text-muted-foreground flex-shrink-0">
                {step.time}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
