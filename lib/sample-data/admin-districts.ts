import adminDistrictGeo from "@/lib/sample-data/geo/admin_district.json"
import type { GeoCollection } from "./types"

type AdminDistrictProps = {
  district_id: string
  name_en: string
  name_ko: string
  gadm_name?: string
  country?: string
  admin_level?: number
  source?: string
}

const collection = adminDistrictGeo as GeoCollection<AdminDistrictProps>

export type AdminDistrictZone = {
  id: string
  nameEn: string
  nameKo: string
  /** GeoJSON geometry for Leaflet L.geoJSON */
  geometry: GeoCollection<AdminDistrictProps>["features"][0]["geometry"]
}

export const adminDistrictZones: AdminDistrictZone[] = collection.features.map(
  (f) => ({
    id: f.properties.district_id,
    nameEn: f.properties.name_en,
    nameKo: f.properties.name_ko,
    geometry: f.geometry,
  })
)

export const adminDistrictGeoJson = adminDistrictGeo

const FILL: Record<string, string> = {
  "Brunei-Muara": "#3b82f6",
  Belait: "#8b5cf6",
  Tutong: "#06b6d4",
  Temburong: "#10b981",
}

export function adminDistrictFillColor(districtId: string): string {
  return FILL[districtId] ?? "#64748b"
}
