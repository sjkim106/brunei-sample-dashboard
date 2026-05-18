"use client"

import { CircleHelp } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { pickLocalized, useI18n } from "@/lib/i18n"
import { PANEL_HELP, type PanelHelpId } from "@/lib/panel-help"
import { cn } from "@/lib/utils"

interface PanelHelpButtonProps {
  panelId: PanelHelpId
  className?: string
}

export function PanelHelpButton({ panelId, className }: PanelHelpButtonProps) {
  const { language } = useI18n()
  const entry = PANEL_HELP[panelId]
  const isKo = language === "ko"

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent",
            className
          )}
          aria-label={isKo ? "패널 설명 보기" : "View panel help"}
        >
          <CircleHelp className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        className="w-80 max-w-[calc(100vw-2rem)] p-0"
      >
        <div className="border-b border-border px-3 py-2.5">
          <p className="text-sm font-medium">
            {pickLocalized(language, entry.titleKo, entry.titleEn)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {isKo ? "패널 안내" : "Panel guide"}
          </p>
        </div>
        <div className="px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          {pickLocalized(language, entry.descriptionKo, entry.descriptionEn)}
        </div>
      </PopoverContent>
    </Popover>
  )
}
