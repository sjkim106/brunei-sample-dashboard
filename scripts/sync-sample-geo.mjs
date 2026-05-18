#!/usr/bin/env node
/**
 * Sync data/*.geojson and dma_timeseries_hourly.csv into lib/sample-data/
 * Run: npm run sync:geo
 */
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, "..")
const dataDir = path.join(root, "data")
const geoOut = path.join(root, "lib/sample-data/geo")
const timeseriesOut = path.join(root, "lib/sample-data/timeseries.json")

const geoFiles = [
  "admin_district",
  "dma_boundary",
  "leak_event",
  "pressure_sensor",
  "pipe_network",
  "reservoir",
  "prv_station",
  "flow_meter",
  "valve",
]

fs.mkdirSync(geoOut, { recursive: true })

for (const name of geoFiles) {
  const src = path.join(dataDir, `${name}.geojson`)
  const dest = path.join(geoOut, `${name}.json`)
  if (!fs.existsSync(src)) {
    console.warn(`skip missing: ${src}`)
    continue
  }
  const raw = fs.readFileSync(src, "utf8")
  JSON.parse(raw)
  fs.writeFileSync(dest, raw)
  console.log(`✓ ${name}.json`)
}

const csvPath = path.join(dataDir, "dma_timeseries_hourly.csv")
if (fs.existsSync(csvPath)) {
  const lines = fs.readFileSync(csvPath, "utf8").trim().split("\n")
  const headers = lines[0].split(",")
  const rows = lines.slice(1).map((line) => {
    const v = line.split(",")
    const o = {}
    headers.forEach((h, i) => {
      o[h] = v[i]
    })
    return o
  })
  fs.writeFileSync(timeseriesOut, JSON.stringify(rows))
  console.log(`✓ timeseries.json (${rows.length} rows)`)
}

console.log("Done.")
