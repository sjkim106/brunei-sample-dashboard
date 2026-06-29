"use client"

import Link from "next/link"
import { ArrowLeft, Shield } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LanguageSwitcher } from "@/components/dashboard/language-switcher"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export function SettingsShell() {
  const { t } = useI18n()

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="shrink-0 flex items-center justify-between px-4 lg:px-6 py-3 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground flex-shrink-0"
            asChild
          >
            <Link href="/" aria-label={t("common.backToDashboard")}>
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-primary/10 border border-primary/20 flex-shrink-0">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg lg:text-xl font-semibold text-foreground truncate">
                {t("settings.title")}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5 hidden sm:block">
                {t("settings.subtitle")}
              </p>
            </div>
          </div>
        </div>
        <LanguageSwitcher />
      </header>

      {/* Body: LNB + Content */}
      <div className="flex-1 flex min-h-0">
        <aside
          className={cn(
            "w-56 lg:w-64 shrink-0 border-r border-border bg-card/40",
            "hidden md:flex flex-col",
          )}
          aria-label={t("settings.lnbLabel")}
        >
          <div className="px-4 py-3 border-b border-border">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("settings.menu")}
            </p>
          </div>
          <div className="flex-1 flex items-center justify-center p-6">
            <p className="text-sm text-muted-foreground text-center">
              {t("settings.lnbPlaceholder")}
            </p>
          </div>
        </aside>

        <main className="flex-1 min-w-0 overflow-auto">
          <div className="h-full flex items-center justify-center p-6 lg:p-8">
            <p className="text-sm text-muted-foreground text-center max-w-md">
              {t("settings.contentPlaceholder")}
            </p>
          </div>
        </main>
      </div>

      {/* Footer */}
      <footer className="shrink-0 px-4 lg:px-6 py-3 border-t border-border bg-card/60 text-xs text-muted-foreground flex items-center justify-between gap-4">
        <span>{t("settings.footer")}</span>
        <span className="hidden sm:inline">Brunei Smart Nation</span>
      </footer>
    </div>
  )
}
