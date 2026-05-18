#!/usr/bin/env node
/**
 * Rebuild pipe network topology + snap leaks/sensors/flow/reservoir onto pipe LineStrings.
 * Order: chain pipes FIRST, then snap all assets to final geometry.
 * Run: node scripts/rebuild-pipe-assets.mjs && npm run sync:geo
 */
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(__dirname, "..", "data")

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, `${name}.geojson`), "utf8"))
}

function writeJson(name, obj) {
  fs.writeFileSync(path.join(dataDir, `${name}.geojson`), JSON.stringify(obj, null, 2) + "\n")
}

function writeCsv(name, headers, rows) {
  const lines = [headers.join(",")]
  for (const row of rows) {
    lines.push(headers.map((h) => row[h] ?? "").join(","))
  }
  fs.writeFileSync(path.join(dataDir, `${name}.csv`), lines.join("\n") + "\n")
}

/** Point at fraction t ∈ [0,1] along full LineString (multi-vertex). */
function pointOnLine(coords, t) {
  const n = coords.length
  if (n < 2) return [...(coords[0] ?? [0, 0])]
  const segments = []
  let total = 0
  for (let i = 0; i < n - 1; i++) {
    const [lng0, lat0] = coords[i]
    const [lng1, lat1] = coords[i + 1]
    const len = Math.hypot(lng1 - lng0, lat1 - lat0)
    segments.push({ i, len })
    total += len
  }
  if (total === 0) return [...coords[0]]
  let target = Math.max(0, Math.min(1, t)) * total
  for (const seg of segments) {
    if (target <= seg.len || seg === segments[segments.length - 1]) {
      const u = seg.len > 0 ? target / seg.len : 0
      const [lng0, lat0] = coords[seg.i]
      const [lng1, lat1] = coords[seg.i + 1]
      return [lng0 + (lng1 - lng0) * u, lat0 + (lat1 - lat0) * u]
    }
    target -= seg.len
  }
  return [...coords[n - 1]]
}

function bboxFromRing(ring) {
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const [lng, lat] of ring) {
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }
  return { minLng, maxLng, minLat, maxLat }
}

/** Orthogonal path: ㄱ (hv) or ㄴ (vh) — only axis-aligned segments. */
function orthoPath(a, b, mode = "hv") {
  const [lng0, lat0] = a
  const [lng1, lat1] = b
  if (Math.abs(lng1 - lng0) < 1e-9) return [[lng0, lat0], [lng1, lat1]]
  if (Math.abs(lat1 - lat0) < 1e-9) return [[lng0, lat0], [lng1, lat1]]
  if (mode === "vh") {
    return [
      [lng0, lat0],
      [lng0, lat1],
      [lng1, lat1],
    ]
  }
  return [
    [lng0, lat0],
    [lng1, lat0],
    [lng1, lat1],
  ]
}

function polylineLengthM(coords) {
  let sum = 0
  for (let i = 0; i < coords.length - 1; i++) {
    sum += distMeters(coords[i], coords[i + 1])
  }
  return Math.round(sum * 10) / 10
}

/**
 * DMA internal tree: trunk along bottom → east riser → cross main → branches (grid / ㄱ·ㄴ).
 */
function layoutPipesInDma(features, bbox) {
  const sorted = [...features].sort((a, b) =>
    a.properties.pipe_id.localeCompare(b.properties.pipe_id)
  )
  if (!bbox || sorted.length === 0) return sorted

  const margin = 0.1
  const w = bbox.maxLng - bbox.minLng
  const h = bbox.maxLat - bbox.minLat
  if (w < 1e-7 || h < 1e-7) return sorted

  const x0 = bbox.minLng + w * margin
  const y0 = bbox.minLat + h * margin
  const x1 = bbox.maxLng - w * margin
  const y1 = bbox.maxLat - h * margin
  const xm = x0 + w * 0.38
  const xc = x0 + w * 0.58
  const ym = y0 + h * 0.5

  const J = {
    inlet: [x0, y0],
    se: [x1, y0],
    trunkMid: [xm, y0],
    eastMid: [x1, ym],
    center: [xc, ym],
    north: [xc, y1],
    outlet: [x0, y1],
  }

  const routes = [
    orthoPath(J.inlet, J.se, "hv"),
    orthoPath(J.se, J.eastMid, "vh"),
    orthoPath(J.eastMid, J.center, "hv"),
    orthoPath(J.center, J.north, "vh"),
    orthoPath(J.trunkMid, J.center, "vh"),
    orthoPath(J.north, J.outlet, "hv"),
  ]

  sorted.forEach((f, i) => {
    const coords = routes[i] ?? routes[routes.length - 1]
    f.geometry.coordinates = coords
    if (f.properties.length_m != null) {
      f.properties.length_m = polylineLengthM(coords)
    }
  })
  return sorted
}

function distMeters(lngLatA, lngLatB) {
  const [lng0, lat0] = lngLatA
  const [lng1, lat1] = lngLatB
  const dx = (lng1 - lng0) * 111320 * Math.cos(((lat0 + lat1) / 2) * (Math.PI / 180))
  const dy = (lat1 - lat0) * 110540
  return Math.hypot(dx, dy)
}

function snapToPipe(pipeFeature, t) {
  const [lng, lat] = pointOnLine(pipeFeature.geometry.coordinates, t)
  return [lng, lat]
}

const pipeGeo = readJson("pipe_network")
const leakGeo = readJson("leak_event")
const sensorGeo = readJson("pressure_sensor")
const flowGeo = readJson("flow_meter")
const reservoirGeo = readJson("reservoir")
const dmaBoundary = readJson("dma_boundary")

const dmaBboxById = new Map()
for (const f of dmaBoundary.features) {
  const ring = f.geometry.coordinates[0]
  dmaBboxById.set(f.properties.dma_id, bboxFromRing(ring))
}

// --- 1. Orthogonal pipe layout per DMA (grid / ㄱ·ㄴ tree) ---
const pipesByDma = new Map()
for (const f of pipeGeo.features) {
  const dma = f.properties.dma_id
  if (!pipesByDma.has(dma)) pipesByDma.set(dma, [])
  pipesByDma.get(dma).push(f)
}

const pipeById = new Map()
const rebuiltPipes = []
for (const [dmaId, features] of pipesByDma) {
  const bbox = dmaBboxById.get(dmaId)
  for (const f of layoutPipesInDma(features, bbox)) {
    rebuiltPipes.push(f)
    pipeById.set(f.properties.pipe_id, f)
  }
}
pipeGeo.features = rebuiltPipes
console.log("✓ Pipe layouts: orthogonal grid tree per DMA")

// Refresh DMA groups from final geometry
pipesByDma.clear()
for (const f of pipeGeo.features) {
  const dma = f.properties.dma_id
  if (!pipesByDma.has(dma)) pipesByDma.set(dma, [])
  pipesByDma.get(dma).push(f)
}

// --- 2. Assign leak → pipe + chainage (no coords yet) ---
const leakAssignments = []
for (const f of leakGeo.features) {
  const dma = f.properties.dma_id
  const dmaPipes = [...(pipesByDma.get(dma) ?? [])].sort((a, b) =>
    a.properties.pipe_id.localeCompare(b.properties.pipe_id)
  )
  const idx = parseInt(f.properties.leak_id.split("-").pop(), 10) || 1
  const pipeIndex = Math.min(dmaPipes.length - 1, (idx % 4) + 1)
  const pipe = dmaPipes[pipeIndex] ?? dmaPipes[0]
  const chainageT = Math.min(0.85, 0.3 + (idx % 5) * 0.11)
  if (pipe) {
    f.properties.pipe_id = pipe.properties.pipe_id
    f.properties.chainage_t = chainageT
    leakAssignments.push({ leak: f, pipe, chainageT })
  }
}

// --- 3. Monitoring status from open leaks ---
const activeLeakPipes = new Set()
for (const f of leakGeo.features) {
  const st = f.properties.repair_status
  if (st !== "CLOSED" && st !== "RESOLVED" && f.properties.pipe_id) {
    activeLeakPipes.add(f.properties.pipe_id)
  }
}

const roles = ["TRUNK", "DISTRIBUTION", "DISTRIBUTION", "SERVICE", "SERVICE", "DISTRIBUTION"]
for (const f of pipeGeo.features) {
  const dma = f.properties.dma_id
  const dmaPipes = pipesByDma.get(dma) ?? []
  const i = dmaPipes.indexOf(f)
  const pid = f.properties.pipe_id
  const hasLeak = activeLeakPipes.has(pid)
  const dmaLeak = dmaPipes.some((p) => activeLeakPipes.has(p.properties.pipe_id))
  f.properties.pipe_role = roles[i] ?? "SERVICE"
  f.properties.is_dma_inlet = i === 0 ? "true" : "false"
  f.properties.is_dma_outlet = i === dmaPipes.length - 1 ? "true" : "false"
  f.properties.monitoring_status = hasLeak
    ? "CRITICAL"
    : dmaLeak
      ? "LEAK_RISK"
      : "NORMAL"
  f.properties.status = hasLeak ? "LEAK_DETECTED" : "ACTIVE"
}

const dmaWithOpenLeak = new Set()
for (const pid of activeLeakPipes) {
  const p = pipeById.get(pid)
  if (p) dmaWithOpenLeak.add(p.properties.dma_id)
}

/** Open-leak chainage per pipe (for nearest-sensor CRITICAL). */
const leakChainageByPipe = new Map()
for (const f of leakGeo.features) {
  const st = f.properties.repair_status
  if (st !== "CLOSED" && st !== "RESOLVED" && f.properties.pipe_id) {
    leakChainageByPipe.set(f.properties.pipe_id, f.properties.chainage_t ?? 0.45)
  }
}

function syncSensorAlarm(sensorFeature, pipeId, chainageT) {
  const leakT = pipeId ? leakChainageByPipe.get(pipeId) : undefined
  if (leakT != null) {
    if (Math.abs(chainageT - leakT) < 0.18) {
      sensorFeature.properties.alarm_status = "CRITICAL"
      sensorFeature.properties.pressure_bar =
        Math.round(sensorFeature.properties.pressure_bar * 0.72 * 100) / 100
    } else {
      sensorFeature.properties.alarm_status = "WARNING"
      sensorFeature.properties.pressure_bar =
        Math.round(sensorFeature.properties.pressure_bar * 0.88 * 100) / 100
    }
    return
  }
  const pipe = pipeId ? pipeById.get(pipeId) : undefined
  if (
    pipe?.properties.monitoring_status === "LEAK_RISK" &&
    sensorFeature.properties.alarm_status === "NORMAL"
  ) {
    sensorFeature.properties.alarm_status = "WARNING"
    sensorFeature.properties.pressure_bar =
      Math.round(sensorFeature.properties.pressure_bar * 0.92 * 100) / 100
  }
}

// --- 4. Snap ALL assets to final pipe geometry ---
for (const f of leakGeo.features) {
  const pipe = pipeById.get(f.properties.pipe_id)
  const t = f.properties.chainage_t ?? 0.45
  if (pipe) {
    f.geometry.coordinates = snapToPipe(pipe, t)
  }
}

const sensorRows = []
let si = 0
for (const f of sensorGeo.features) {
  const dma = f.properties.dma_id
  const dmaPipes = [...(pipesByDma.get(dma) ?? [])].sort((a, b) =>
    a.properties.pipe_id.localeCompare(b.properties.pipe_id)
  )
  const slot = si % 3
  let pipe = dmaPipes[Math.min(dmaPipes.length - 1, slot + 1)] ?? dmaPipes[0]
  const leakPipeInDma = dmaPipes.find((p) => activeLeakPipes.has(p.properties.pipe_id))
  if (slot === 0 && leakPipeInDma) pipe = leakPipeInDma
  si++
  if (pipe) {
    let t = 0.22 + slot * 0.24
    if (activeLeakPipes.has(pipe.properties.pipe_id)) {
      t = leakChainageByPipe.get(pipe.properties.pipe_id) ?? t
    }
    f.properties.pipe_id = pipe.properties.pipe_id
    f.properties.chainage_t = t
    f.properties.node_role = slot === 0 ? "INLET" : slot === 1 ? "MID" : "OUTLET"
    f.geometry.coordinates = snapToPipe(pipe, t)
    syncSensorAlarm(f, pipe.properties.pipe_id, t)
  }
  sensorRows.push({
    sensor_id: f.properties.sensor_id,
    dma_id: f.properties.dma_id,
    pipe_id: f.properties.pipe_id ?? "",
    chainage_t: f.properties.chainage_t ?? "",
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    pressure_bar: f.properties.pressure_bar,
    min_pressure_bar: f.properties.min_pressure_bar,
    max_pressure_bar: f.properties.max_pressure_bar,
    alarm_status: f.properties.alarm_status,
    telemetry: f.properties.telemetry,
    last_update: f.properties.last_update,
  })
}

const flowRows = []
for (const f of flowGeo.features) {
  const dma = f.properties.dma_id
  const dmaPipes = pipesByDma.get(dma) ?? []
  const inlet = dmaPipes.find((p) => p.properties.is_dma_inlet === "true") ?? dmaPipes[0]
  if (inlet) {
    f.properties.pipe_id = inlet.properties.pipe_id
    f.properties.chainage_t = 0.06
    f.geometry.coordinates = snapToPipe(inlet, 0.06)
  }
  flowRows.push({
    meter_id: f.properties.meter_id,
    dma_id: f.properties.dma_id,
    pipe_id: f.properties.pipe_id ?? "",
    chainage_t: f.properties.chainage_t ?? "",
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    current_flow_lps: f.properties.current_flow_lps,
    status: f.properties.status,
  })
}

const reservoirRows = []
for (const f of reservoirGeo.features) {
  const dma = f.properties.dma_id
  const dmaPipes = pipesByDma.get(dma) ?? []
  const outlet =
    dmaPipes.find((p) => p.properties.is_dma_outlet === "true") ?? dmaPipes[dmaPipes.length - 1]
  if (outlet) {
    f.properties.pipe_id = outlet.properties.pipe_id
    f.properties.chainage_t = 0.94
    f.geometry.coordinates = snapToPipe(outlet, 0.94)
  }
  reservoirRows.push({
    reservoir_id: f.properties.reservoir_id,
    dma_id: f.properties.dma_id,
    pipe_id: f.properties.pipe_id ?? "",
    chainage_t: f.properties.chainage_t ?? "",
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    capacity_ml: f.properties.capacity_ml,
    level_percent: f.properties.level_percent,
    status: f.properties.status,
  })
}

// --- 5. Validate leak snap ---
let maxDist = 0
for (const f of leakGeo.features) {
  const pipe = pipeById.get(f.properties.pipe_id)
  if (!pipe) {
    console.error(`Missing pipe for ${f.properties.leak_id}`)
    process.exit(1)
  }
  const d = distMeters(f.geometry.coordinates, snapToPipe(pipe, f.properties.chainage_t ?? 0.45))
  maxDist = Math.max(maxDist, d)
  if (d > 1) {
    console.error(`Leak ${f.properties.leak_id} off pipe by ${d.toFixed(2)}m`)
    process.exit(1)
  }
}
console.log(`✓ Leak snap validation OK (max ${maxDist.toFixed(3)}m)`)

let sensorMismatch = 0
for (const f of sensorGeo.features) {
  const pid = f.properties.pipe_id
  if (activeLeakPipes.has(pid) && f.properties.alarm_status === "NORMAL") {
    sensorMismatch++
    console.error(`Sensor ${f.properties.sensor_id} NORMAL on leak pipe ${pid}`)
  }
}
if (sensorMismatch > 0) process.exit(1)
console.log(`✓ Sensor alarm aligned with leak pipes (${activeLeakPipes.size} leak pipes)`)

writeJson("pipe_network", pipeGeo)
writeJson("leak_event", leakGeo)
writeJson("pressure_sensor", sensorGeo)
writeJson("flow_meter", flowGeo)
writeJson("reservoir", reservoirGeo)

writeCsv(
  "pipe_network",
  [
    "pipe_id",
    "dma_id",
    "pipe_role",
    "is_dma_inlet",
    "is_dma_outlet",
    "monitoring_status",
    "material",
    "diameter_mm",
    "install_year",
    "pressure_class",
    "status",
    "roughness",
    "length_m",
  ],
  pipeGeo.features.map((f) => ({ ...f.properties }))
)

writeCsv(
  "leak_event",
  [
    "leak_id",
    "dma_id",
    "pipe_id",
    "chainage_t",
    "lat",
    "lon",
    "severity",
    "estimated_loss_m3d",
    "detection_method",
    "repair_status",
    "pipe_material",
    "pipe_diameter_mm",
    "start_time",
  ],
  leakGeo.features.map((f) => ({
    leak_id: f.properties.leak_id,
    dma_id: f.properties.dma_id,
    pipe_id: f.properties.pipe_id ?? "",
    chainage_t: f.properties.chainage_t ?? "",
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    severity: f.properties.severity,
    estimated_loss_m3d: f.properties.estimated_loss_m3d,
    detection_method: f.properties.detection_method,
    repair_status: f.properties.repair_status,
    pipe_material: f.properties.pipe_material,
    pipe_diameter_mm: f.properties.pipe_diameter_mm,
    start_time: f.properties.start_time,
  }))
)

writeCsv(
  "pressure_sensor",
  [
    "sensor_id",
    "dma_id",
    "pipe_id",
    "chainage_t",
    "lat",
    "lon",
    "pressure_bar",
    "min_pressure_bar",
    "max_pressure_bar",
    "alarm_status",
    "telemetry",
    "last_update",
  ],
  sensorRows
)

writeCsv(
  "flow_meter",
  ["meter_id", "dma_id", "pipe_id", "chainage_t", "lat", "lon", "current_flow_lps", "status"],
  flowRows
)

writeCsv(
  "reservoir",
  [
    "reservoir_id",
    "dma_id",
    "pipe_id",
    "chainage_t",
    "lat",
    "lon",
    "capacity_ml",
    "level_percent",
    "status",
  ],
  reservoirRows
)

console.log("✓ Rebuilt pipe network + snapped assets")
console.log(`✓ ${leakGeo.features.length} leaks, ${sensorGeo.features.length} sensors`)
