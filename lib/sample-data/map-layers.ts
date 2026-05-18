import type { GeoCollection } from "./types"
import valveGeo from "@/lib/sample-data/geo/valve.json"
import flowMeterGeo from "@/lib/sample-data/geo/flow_meter.json"
import reservoirGeo from "@/lib/sample-data/geo/reservoir.json"
import prvStationGeo from "@/lib/sample-data/geo/prv_station.json"

export type WaterMapLayerId =
  | "adminZones"
  | "alerts"
  | "sensors"
  | "pipes"
  | "repair"
  | "valves"
  | "flowMeters"
  | "reservoirs"
  | "prv"

export type WaterMapLayers = Record<WaterMapLayerId, boolean>

export const DEFAULT_WATER_MAP_LAYERS: WaterMapLayers = {
  adminZones: true,
  alerts: true,
  sensors: true,
  pipes: true,
  repair: true,
  valves: false,
  flowMeters: true,
  reservoirs: true,
  prv: false,
}

/** @deprecated Zone choropleth removed; kept for type compatibility where still referenced */
export type ChoroplethMode = "nrw" | "risk"

export type MapPointLayer = {
  id: string
  dmaId: string
  pipeId?: string
  coordinates: [number, number]
  label: string
  status: string
  meta?: string
}

function toLatLng(coords: number[]): [number, number] {
  return [coords[1], coords[0]]
}

type ValveProps = {
  valve_id: string
  dma_id: string
  valve_type: string
  status: string
  diameter_mm: number
}

type FlowProps = {
  meter_id: string
  dma_id: string
  pipe_id?: string
  current_flow_lps: number
  status: string
}

type ReservoirProps = {
  reservoir_id: string
  dma_id: string
  pipe_id?: string
  level_percent: number
  status: string
}

type PrvProps = {
  prv_id: string
  dma_id: string
  inlet_pressure_bar: number
  outlet_pressure_bar: number
  status: string
}

export const mapValves: MapPointLayer[] = (
  valveGeo as GeoCollection<ValveProps>
).features.map((f) => ({
  id: f.properties.valve_id,
  dmaId: f.properties.dma_id,
  coordinates: toLatLng(f.geometry.coordinates as number[]),
  label: f.properties.valve_id,
  status: f.properties.status,
  meta: `${f.properties.valve_type} · Ø${f.properties.diameter_mm}mm`,
}))

export const mapFlowMeters: MapPointLayer[] = (
  flowMeterGeo as GeoCollection<FlowProps>
).features.map((f) => ({
  id: f.properties.meter_id,
  dmaId: f.properties.dma_id,
  pipeId: f.properties.pipe_id,
  coordinates: toLatLng(f.geometry.coordinates as number[]),
  label: f.properties.meter_id,
  status: f.properties.status,
  meta: `${f.properties.pipe_id ?? ""} · ${f.properties.current_flow_lps} L/s`,
}))

export const mapReservoirs: MapPointLayer[] = (
  reservoirGeo as GeoCollection<ReservoirProps>
).features.map((f) => ({
  id: f.properties.reservoir_id,
  dmaId: f.properties.dma_id,
  pipeId: f.properties.pipe_id,
  coordinates: toLatLng(f.geometry.coordinates as number[]),
  label: f.properties.reservoir_id,
  status: f.properties.status,
  meta: `${f.properties.pipe_id ?? ""} · ${f.properties.level_percent}%`,
}))

export const mapPrvStations: MapPointLayer[] = (
  prvStationGeo as GeoCollection<PrvProps>
).features.map((f) => ({
  id: f.properties.prv_id,
  dmaId: f.properties.dma_id,
  coordinates: toLatLng(f.geometry.coordinates as number[]),
  label: f.properties.prv_id,
  status: f.properties.status,
  meta: `${f.properties.inlet_pressure_bar} → ${f.properties.outlet_pressure_bar} bar`,
}))

export function riskFillColor(risk: string): string {
  const u = risk.toUpperCase()
  if (u === "HIGH") return "#ef4444"
  if (u === "MEDIUM") return "#f97316"
  return "#22c55e"
}
