"use client"

import Link from "next/link"
import { Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

interface SettingsButtonProps {
  className?: string
  variant?: "ghost" | "outline"
  size?: "icon" | "sm"
}

export function SettingsButton({
  className,
  variant = "outline",
  size = "sm",
}: SettingsButtonProps) {
  const { t } = useI18n()

  return (
    <Button
      variant={variant}
      size={size}
      className={cn(
        "border-border text-muted-foreground hover:text-foreground hover:bg-secondary",
        size === "icon" && "h-9 w-9",
        size === "sm" && "gap-2",
        className,
      )}
      asChild
    >
      <Link href="/settings" aria-label={t("settings.title")}>
        <Settings className="h-4 w-4" />
        {size === "sm" && <span className="hidden sm:inline">{t("settings.title")}</span>}
      </Link>
    </Button>
  )
}
