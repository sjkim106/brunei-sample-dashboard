import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type InfraIconType =
  | "water-treatment"
  | "pump-station"
  | "reservoir"
  | "booster-station"
  | "relay-pump"
  | "power"
  | "communication"
  | "transport"

export type GisMarkerType =
  | "leak"
  | "sensor"
  | "repair"
  | "incident"
  | "team"
  | "shelter"
  | "valve"
  | "flow-meter"
  | "reservoir"
  | "prv"

type IconProps = {
  className?: string
  size?: number
}

function SvgRoot({
  className,
  size = 20,
  children,
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      {children}
    </svg>
  )
}

const stroke = {
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
}

export function InfrastructurePanelIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <path {...stroke} d="M4 18V8l4-2 4 2v10M12 6l4-2 4 2v12" />
      <circle {...stroke} cx="8" cy="13" r="1.5" fill="currentColor" />
      <circle {...stroke} cx="16" cy="11" r="1.5" fill="currentColor" />
      <path {...stroke} d="M8 13h8M12 6v7" />
    </SvgRoot>
  )
}

export function GisMapPanelIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <path {...stroke} d="M3 6l7-3 7 3 4-2v13l-4 2-7-3-7 3-4-2V4z" />
      <path {...stroke} d="M10 3v13M17 6v13" />
      <circle {...stroke} cx="14" cy="14" r="2" fill="currentColor" fillOpacity={0.25} />
    </SvgRoot>
  )
}

function WaterTreatmentIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <path {...stroke} d="M5 20V10l7-3 7 3v10" />
      <path {...stroke} d="M9 14h6M9 11h6" />
      <path {...stroke} d="M4 20h16" />
      <path {...stroke} d="M7 20c0-2 2-3.5 5-3.5s5 1.5 5 3.5" />
    </SvgRoot>
  )
}

function PumpStationIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <circle {...stroke} cx="12" cy="12" r="6" />
      <path {...stroke} d="M12 6v12M6 12h12M8.5 8.5l7 7M15.5 8.5l-7 7" />
      <path {...stroke} d="M12 3v2M12 19v2" />
    </SvgRoot>
  )
}

function ReservoirIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <path {...stroke} d="M8 5h8l2 3v11H6V8l2-3z" />
      <path {...stroke} d="M8 14h8" />
      <path {...stroke} d="M10 17h4" />
      <ellipse {...stroke} cx="12" cy="5" rx="4" ry="1.5" />
    </SvgRoot>
  )
}

function BoosterStationIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <rect {...stroke} x="9" y="8" width="6" height="12" rx="1" />
      <path {...stroke} d="M12 4v4M10 4h4" />
      <path {...stroke} d="M12 16v4M10 20h4" />
      <path {...stroke} d="M6 12h3M15 12h3" />
    </SvgRoot>
  )
}

function RelayPumpIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <circle {...stroke} cx="7" cy="12" r="3.5" />
      <circle {...stroke} cx="17" cy="12" r="3.5" />
      <path {...stroke} d="M10.5 12h3M7 9.5V14.5M17 9.5V14.5" />
      <path {...stroke} d="M4 12H3M21 12h-1" />
    </SvgRoot>
  )
}

function PowerSubstationIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <rect {...stroke} x="5" y="7" width="14" height="12" rx="1.5" />
      <path {...stroke} d="M12 4v3M9 4h6" />
      <path {...stroke} d="M12 10v6M10 13h4" fill="currentColor" fillOpacity={0.2} />
    </SvgRoot>
  )
}

function CommunicationTowerIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <path {...stroke} d="M12 4l-6 16h12L12 4z" />
      <path {...stroke} d="M8 14h8" />
      <path {...stroke} d="M6 10c2-1 4-1 6 0s4 1 6 0M5 7c3-1.5 6-1.5 9 0" />
    </SvgRoot>
  )
}

function TransportHubIcon({ className, size }: IconProps) {
  return (
    <SvgRoot className={className} size={size}>
      <rect {...stroke} x="4" y="8" width="16" height="9" rx="2" />
      <path {...stroke} d="M4 13h16M8 8V6a1 1 0 011-1h6a1 1 0 011 1v2" />
      <circle {...stroke} cx="8" cy="18" r="1.5" fill="currentColor" />
      <circle {...stroke} cx="16" cy="18" r="1.5" fill="currentColor" />
    </SvgRoot>
  )
}

const INFRA_ICONS: Record<InfraIconType, (props: IconProps) => ReactNode> = {
  "water-treatment": WaterTreatmentIcon,
  "pump-station": PumpStationIcon,
  reservoir: ReservoirIcon,
  "booster-station": BoosterStationIcon,
  "relay-pump": RelayPumpIcon,
  power: PowerSubstationIcon,
  communication: CommunicationTowerIcon,
  transport: TransportHubIcon,
}

export function InfrastructureIcon({
  type,
  className,
  size,
}: IconProps & { type: InfraIconType }) {
  const Icon = INFRA_ICONS[type]
  return <Icon className={className} size={size} />
}

export function getInfraIconType(
  item: { id?: string; iconType?: InfraIconType; name?: string; nameEn?: string }
): InfraIconType {
  if (item.iconType) return item.iconType
  const idMap: Record<string, InfraIconType> = {
    "WI-001": "water-treatment",
    "WI-002": "pump-station",
    "WI-003": "reservoir",
    "WI-004": "booster-station",
    "WI-005": "relay-pump",
    "INF-001": "power",
    "INF-002": "communication",
    "INF-003": "water-treatment",
    "INF-004": "transport",
    "INF-005": "pump-station",
  }
  if (item.id && idMap[item.id]) return idMap[item.id]
  const label = `${item.name ?? ""} ${item.nameEn ?? ""}`.toLowerCase()
  if (label.includes("treatment") || label.includes("정수")) return "water-treatment"
  if (label.includes("reservoir") || label.includes("배수지")) return "reservoir"
  if (label.includes("booster") || label.includes("가압")) return "booster-station"
  if (label.includes("relay") || label.includes("중계")) return "relay-pump"
  if (label.includes("pump") || label.includes("펌프")) return "pump-station"
  if (label.includes("substation") || label.includes("변전")) return "power"
  if (label.includes("communication") || label.includes("통신")) return "communication"
  if (label.includes("terminal") || label.includes("버스")) return "transport"
  return "water-treatment"
}

export function infraTypeFromLegacy(
  type: "power" | "water" | "communication" | "transport"
): InfraIconType {
  const map: Record<typeof type, InfraIconType> = {
    power: "power",
    water: "water-treatment",
    communication: "communication",
    transport: "transport",
  }
  return map[type]
}

function markerSvgPaths(type: GisMarkerType): string {
  switch (type) {
    case "leak":
      return `
        <path d="M12 3c-3.5 4.5-6 7.8-6 11a6 6 0 1012 0c0-3.2-2.5-6.5-6-11z" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M12 10v3M12 16h.01" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
      `
    case "sensor":
      return `
        <circle cx="12" cy="12" r="9" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <circle cx="12" cy="12" r="5" fill="none" stroke="#fff" stroke-width="1.2"/>
        <path d="M12 7v5l3 2" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>
      `
    case "repair":
      return `
        <rect x="4" y="9" width="16" height="9" rx="2" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M4 13h16M9 9V7h6v2" stroke="#fff" stroke-width="1.2"/>
        <path d="M14 15l2 2 3-3" stroke="#fff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
      `
    case "incident":
      return `
        <path d="M12 2l9 16H3L12 2z" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M12 9v4M12 16h.01" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
      `
    case "team":
      return `
        <rect x="3" y="8" width="18" height="10" rx="2" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M3 13h18M8 8V6h8v2" stroke="#fff" stroke-width="1.2"/>
        <circle cx="7" cy="19" r="1.5" fill="#fff"/><circle cx="17" cy="19" r="1.5" fill="#fff"/>
      `
    case "shelter":
      return `
        <path d="M12 3L4 11h3v8h10v-8h3L12 3z" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M10 14h4v5h-4v-5z" fill="#fff" fill-opacity="0.9"/>
        <path d="M12 7v2" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
      `
    case "valve":
      return `
        <rect x="6" y="6" width="12" height="12" rx="2" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M12 6v12M6 12h12" stroke="#fff" stroke-width="1.2"/>
      `
    case "flow-meter":
      return `
        <circle cx="12" cy="12" r="8" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M8 12h8M12 8v8" stroke="#fff" stroke-width="1.5"/>
      `
    case "reservoir":
      return `
        <path d="M7 8h10l2 3v9H5V11l2-3z" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M8 14h8" stroke="#fff" stroke-width="1.2"/>
      `
    case "prv":
      return `
        <rect x="9" y="5" width="6" height="14" rx="1" fill="COLOR" stroke="#fff" stroke-width="1.2"/>
        <path d="M6 12h3M15 12h3" stroke="#fff" stroke-width="1.2"/>
      `
  }
}

export function gisMarkerToHtml(
  type: GisMarkerType,
  options: { color: string; size?: number; focused?: boolean; dimmed?: boolean }
): string {
  const size = options.size ?? (options.focused ? 32 : 28)
  const color = options.color
  const paths = markerSvgPaths(type).replace(/COLOR/g, color)
  const dimmed = options.dimmed ? " gis-marker--dimmed" : ""
  const focused = options.focused ? " gis-marker--focused" : ""

  return `<div class="gis-marker${focused}${dimmed}" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 24 24" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">${paths}</svg>
  </div>`
}

export const GIS_MARKER_LABELS: Record<GisMarkerType, { ko: string; en: string }> = {
  leak: { ko: "누수 경보", en: "Leak Alert" },
  sensor: { ko: "센서", en: "Sensor" },
  repair: { ko: "수리팀", en: "Repair Team" },
  incident: { ko: "사건", en: "Incident" },
  team: { ko: "대응팀", en: "Response Team" },
  shelter: { ko: "대피소", en: "Shelter" },
  valve: { ko: "밸브", en: "Valve" },
  "flow-meter": { ko: "유량계", en: "Flow Meter" },
  reservoir: { ko: "저수지", en: "Reservoir" },
  prv: { ko: "가압장", en: "PRV Station" },
}
