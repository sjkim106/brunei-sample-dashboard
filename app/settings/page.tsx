"use client"

import { I18nProvider } from "@/lib/i18n"
import { SettingsShell } from "@/components/settings/settings-shell"

export default function SettingsPage() {
  return (
    <I18nProvider>
      <SettingsShell />
    </I18nProvider>
  )
}
