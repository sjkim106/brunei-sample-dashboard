#!/usr/bin/env node
/**
 * Download Brunei district (ADM1) boundaries from GADM and write data/admin_district.geojson
 * Source: https://gadm.org — academic/non-commercial use; attribute in app About/README
 */
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outPath = path.join(__dirname, "..", "data", "admin_district.geojson")
const GADM_URL = "https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_BRN_1.json"

const NAME_MAP = {
  Belait: { id: "Belait", en: "Belait", ko: "벨라잇" },
  BruneiandMuara: { id: "Brunei-Muara", en: "Brunei-Muara", ko: "브루네이-무아라" },
  Temburong: { id: "Temburong", ko: "템부롱", en: "Temburong" },
  Tutong: { id: "Tutong", en: "Tutong", ko: "투통" },
}

function centroidOfCoords(coords) {
  let sumLng = 0
  let sumLat = 0
  let n = 0
  const walk = (c) => {
    if (typeof c[0] === "number") {
      sumLng += c[0]
      sumLat += c[1]
      n++
      return
    }
    c.forEach(walk)
  }
  walk(coords)
  return n ? [sumLat / n, sumLng / n] : [4.5, 114.7]
}

const res = await fetch(GADM_URL)
if (!res.ok) throw new Error(`GADM fetch failed: ${res.status}`)
const gadm = await res.json()

const features = gadm.features.map((f) => {
  const raw = f.properties.NAME_1
  const meta = NAME_MAP[raw] ?? { id: raw, en: raw, ko: raw }
  const [lat, lng] = centroidOfCoords(f.geometry.coordinates)
  return {
    type: "Feature",
    properties: {
      district_id: meta.id,
      name_en: meta.en,
      name_ko: meta.ko,
      gadm_name: raw,
      country: "Brunei",
      admin_level: 1,
      source: "GADM 4.1",
    },
    geometry: f.geometry,
    _centroid: { lat, lng },
  }
})

const collection = {
  type: "FeatureCollection",
  name: "admin_district",
  metadata: {
    source: "GADM 4.1 (gadm41_BRN_1.json)",
    license: "https://gadm.org/license.html",
    attribution: "GADM (global administrative areas)",
  },
  features: features.map(({ _centroid, ...rest }) => rest),
}

fs.writeFileSync(outPath, JSON.stringify(collection, null, 2) + "\n")
console.log(`✓ ${outPath} (${features.length} districts)`)
features.forEach((f) => {
  const p = f.properties
  console.log(`  - ${p.district_id} (${p.name_ko})`)
})
