"use client"

import { createContext, useContext, useState, useCallback, ReactNode } from "react"

type GisEntityType =
  | "incident"
  | "team"
  | "sensor"
  | "alert"
  | "district"
  | "pipeline"
  | "repair"
  | null

type GisSelection = {
  type: GisEntityType
  id: string | null
}

type GisHover = {
  type: GisEntityType
  id: string | null
}

type MapView = {
  center: [number, number]
  zoom: number
}

type GisContextType = {
  selection: GisSelection
  hover: GisHover
  mapView: MapView
  selectItem: (type: GisEntityType, id: string | null) => void
  hoverItem: (type: GisEntityType, id: string | null) => void
  clearSelection: () => void
  clearHover: () => void
  setMapView: (view: MapView) => void
  focusOnLocation: (lat: number, lng: number, zoom?: number) => void
}

const GisContext = createContext<GisContextType | null>(null)

const DEFAULT_CENTER: [number, number] = [4.9031, 114.9398] // Brunei
const DEFAULT_ZOOM = 12

export function GisProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<GisSelection>({ type: null, id: null })
  const [hover, setHover] = useState<GisHover>({ type: null, id: null })
  const [mapView, setMapView] = useState<MapView>({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM })

  const selectItem = useCallback((type: GisSelection["type"], id: string | null) => {
    setSelection((prev) => {
      if (prev.type === type && prev.id === id) {
        return { type: null, id: null }
      }
      return { type, id }
    })
  }, [])

  const hoverItem = useCallback((type: GisHover["type"], id: string | null) => {
    setHover({ type, id })
  }, [])

  const clearSelection = useCallback(() => {
    setSelection({ type: null, id: null })
  }, [])

  const clearHover = useCallback(() => {
    setHover({ type: null, id: null })
  }, [])

  const focusOnLocation = useCallback((lat: number, lng: number, zoom = 15) => {
    setMapView({ center: [lat, lng], zoom })
  }, [])

  return (
    <GisContext.Provider
      value={{
        selection,
        hover,
        mapView,
        selectItem,
        hoverItem,
        clearSelection,
        clearHover,
        setMapView,
        focusOnLocation,
      }}
    >
      {children}
    </GisContext.Provider>
  )
}

export function useGis() {
  const context = useContext(GisContext)
  if (!context) {
    throw new Error("useGis must be used within a GisProvider")
  }
  return context
}
