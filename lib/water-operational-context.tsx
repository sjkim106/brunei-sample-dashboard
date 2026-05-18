"use client"

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
  ReactNode,
} from "react"
import { useGis } from "@/lib/gis-context"
import { mapCenter } from "@/lib/mock-data"
import {
  getRelatedForAlert,
  getAlertById,
  getPrimaryAlertForDistrict,
  getPrimaryAlertForPipeline,
  getAlertForRepairTeam,
  getWaterOverview,
  type WaterRelatedEntities,
  type WaterOverview,
} from "@/lib/water-relations"
import {
  evaluatePressureVerdict,
  type PressureVerdict,
} from "@/lib/pressure-anomaly"
import type { LeakageAlert } from "@/types/dashboard"

type WaterOperationalContextType = {
  selectedAlertId: string | null
  hasSelection: boolean
  selectedAlert: LeakageAlert | null
  related: WaterRelatedEntities | null
  overview: WaterOverview
  pressureVerdict: PressureVerdict
  selectAlert: (alertId: string) => void
  toggleAlert: (alertId: string) => void
  clearSelection: () => void
  selectFromCluster: (district: string, lat: number, lng: number) => void
}

const WaterOperationalContext = createContext<WaterOperationalContextType | null>(null)

export function WaterOperationalProvider({ children }: { children: ReactNode }) {
  const { selection, selectItem, clearSelection: clearGisSelection, focusOnLocation } = useGis()
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null)

  const overview = useMemo(() => getWaterOverview(), [])

  const selectedAlert = useMemo(
    () => (selectedAlertId ? getAlertById(selectedAlertId) ?? null : null),
    [selectedAlertId]
  )

  const hasSelection = selectedAlert != null

  const related = useMemo(
    () => (selectedAlert ? getRelatedForAlert(selectedAlert) : null),
    [selectedAlert]
  )

  const pressureVerdict = useMemo(
    () =>
      evaluatePressureVerdict(
        selectedAlert,
        related?.sensors ?? overview.sensors
      ),
    [selectedAlert, related?.sensors, overview.sensors]
  )

  const clearSelection = useCallback(() => {
    setSelectedAlertId(null)
    clearGisSelection()
    focusOnLocation(mapCenter[0], mapCenter[1], 12)
  }, [clearGisSelection, focusOnLocation])

  const selectAlert = useCallback(
    (alertId: string) => {
      if (selectedAlertId === alertId) {
        clearSelection()
        return
      }
      const alert = getAlertById(alertId)
      if (!alert) return
      setSelectedAlertId(alertId)
      selectItem("alert", alertId)
      focusOnLocation(alert.coordinates[0], alert.coordinates[1], 15)
    },
    [selectedAlertId, clearSelection, selectItem, focusOnLocation]
  )

  const toggleAlert = useCallback(
    (alertId: string) => {
      selectAlert(alertId)
    },
    [selectAlert]
  )

  const selectFromCluster = useCallback(
    (district: string, lat: number, lng: number) => {
      const alert = getPrimaryAlertForDistrict(district)
      if (alert) {
        selectAlert(alert.id)
        return
      }
      const isDistrictSelected =
        selection.type === "district" && selection.id === district
      if (isDistrictSelected) {
        clearSelection()
        return
      }
      selectItem("district", district)
      focusOnLocation(lat, lng, 14)
    },
    [selectAlert, selection, clearSelection, selectItem, focusOnLocation]
  )

  useEffect(() => {
    clearSelection()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial mount only
  }, [])

  useEffect(() => {
    if (!selection.type && !selection.id) {
      if (selectedAlertId) {
        setSelectedAlertId(null)
        focusOnLocation(mapCenter[0], mapCenter[1], 12)
      }
      return
    }

    if (selection.type === "alert" && selection.id) {
      if (selection.id === selectedAlertId) return
      setSelectedAlertId(selection.id)
      const alert = getAlertById(selection.id)
      if (alert) {
        focusOnLocation(alert.coordinates[0], alert.coordinates[1], 15)
      }
      return
    }

    if (selection.type === "pipeline" && selection.id) {
      const alert = getPrimaryAlertForPipeline(selection.id)
      if (alert && alert.id !== selectedAlertId) {
        setSelectedAlertId(alert.id)
        focusOnLocation(alert.coordinates[0], alert.coordinates[1], 15)
      }
      return
    }

    if (selection.type === "repair" && selection.id) {
      const alert = getAlertForRepairTeam(selection.id)
      if (alert && alert.id !== selectedAlertId) {
        setSelectedAlertId(alert.id)
        focusOnLocation(alert.coordinates[0], alert.coordinates[1], 15)
      }
      return
    }

    if (selection.type === "district" && selection.id) {
      const alert = getPrimaryAlertForDistrict(selection.id)
      if (alert && alert.id !== selectedAlertId) {
        setSelectedAlertId(alert.id)
        focusOnLocation(alert.coordinates[0], alert.coordinates[1], 15)
      }
    }
  }, [selection, selectedAlertId, focusOnLocation])

  const value = useMemo(
    () => ({
      selectedAlertId,
      hasSelection,
      selectedAlert,
      related,
      overview,
      pressureVerdict,
      selectAlert,
      toggleAlert,
      clearSelection,
      selectFromCluster,
    }),
    [
      selectedAlertId,
      hasSelection,
      selectedAlert,
      related,
      overview,
      pressureVerdict,
      selectAlert,
      toggleAlert,
      clearSelection,
      selectFromCluster,
    ]
  )

  return (
    <WaterOperationalContext.Provider value={value}>
      {children}
    </WaterOperationalContext.Provider>
  )
}

export function useWaterOperational() {
  const ctx = useContext(WaterOperationalContext)
  if (!ctx) {
    throw new Error("useWaterOperational must be used within WaterOperationalProvider")
  }
  return ctx
}
