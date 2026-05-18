"use client"

import { useState, useCallback } from "react"
import { I18nProvider } from "@/lib/i18n"
import { GisProvider } from "@/lib/gis-context"
import { WaterOperationalProvider } from "@/lib/water-operational-context"
import { LandingPage } from "./landing-page"
import { DisasterDashboard } from "./disaster-dashboard"
import { WaterDashboard } from "./water-dashboard"
import { DisasterDetailPages } from "./disaster-detail-pages"
import { WaterDetailPages } from "./water-detail-pages"

type Domain = "disaster" | "water"
type DisasterPanel = "gis" | "incidents" | "response" | "shelter" | "timeline"
type WaterPanel = "gis" | "alerts" | "pressure" | "repair" | "supply" | "sensors"

type AppState =
  | { page: "landing" }
  | { page: "disaster" }
  | { page: "water" }
  | { page: "disaster-detail"; panel: DisasterPanel }
  | { page: "water-detail"; panel: WaterPanel }

export function SmartCityDashboard() {
  const [state, setState] = useState<AppState>({ page: "landing" })

  const goLanding = useCallback(() => setState({ page: "landing" }), [])
  const goDisaster = useCallback(() => setState({ page: "disaster" }), [])
  const goWater = useCallback(() => setState({ page: "water" }), [])

  const openDisasterDetail = useCallback((panel: DisasterPanel) => {
    setState({ page: "disaster-detail", panel })
  }, [])

  const openWaterDetail = useCallback((panel: WaterPanel) => {
    setState({ page: "water-detail", panel })
  }, [])

  return (
    <I18nProvider>
      <GisProvider>
        {state.page === "landing" && (
          <LandingPage onNavigate={(domain) => domain === "disaster" ? goDisaster() : goWater()} />
        )}

        {state.page === "disaster" && (
          <DisasterDashboard
            onBack={goLanding}
            onOpenDetail={openDisasterDetail}
          />
        )}

        {(state.page === "water" || state.page === "water-detail") && (
          <WaterOperationalProvider>
            {state.page === "water" && (
              <WaterDashboard
                onBack={goLanding}
                onOpenDetail={openWaterDetail}
              />
            )}
            {state.page === "water-detail" && (
              <WaterDetailPages
                page={state.panel}
                onBack={goWater}
                onBackToDashboard={goLanding}
              />
            )}
          </WaterOperationalProvider>
        )}

        {state.page === "disaster-detail" && (
          <DisasterDetailPages
            page={state.panel}
            onBack={goDisaster}
            onBackToDashboard={goLanding}
          />
        )}
      </GisProvider>
    </I18nProvider>
  )
}
