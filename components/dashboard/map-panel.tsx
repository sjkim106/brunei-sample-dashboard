'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { useGis } from '@/lib/gis-context'
import { pickLocalized, useI18n } from '@/lib/i18n'
import {
  gisMarkerToHtml,
  GIS_MARKER_LABELS,
  GisMapPanelIcon,
  type GisMarkerType,
} from '@/components/icons/dashboard-icons'
import type { Incident, ResponseTeam, LeakageAlert, Sensor, PipeLine, Shelter, RoadClosure, RepairTeam } from '@/types/dashboard'
import {
  DEFAULT_WATER_MAP_LAYERS,
  mapFlowMeters,
  mapPrvStations,
  mapReservoirs,
  mapValves,
  type MapPointLayer,
  type WaterMapLayers,
} from '@/lib/sample-data/map-layers'
import {
  adminDistrictGeoJson,
  adminDistrictFillColor,
} from '@/lib/sample-data/admin-districts'

// Leaflet 타입만 import (런타임에 영향 없음)
import type * as LType from 'leaflet'

export type WaterMapFocus = {
  alertId: string
  pipelineId?: string
  sensorIds: string[]
  repairTeamIds: string[]
  siblingAlertIds: string[]
}

interface MapPanelProps {
  incidents?: Incident[]
  teams?: ResponseTeam[]
  alerts?: LeakageAlert[]
  sensors?: Sensor[]
  pipelines?: PipeLine[]
  shelters?: Shelter[]
  roadClosures?: RoadClosure[]
  repairTeams?: RepairTeam[]
  mode: 'disaster' | 'water'
  waterFocus?: WaterMapFocus
  /** Highlight pipes in this DMA meter zone when an alert is selected */
  selectedDmaId?: string | null
  waterLayers?: WaterMapLayers
  className?: string
}

export function MapPanel({
  incidents = [],
  teams = [],
  alerts = [],
  sensors = [],
  pipelines = [],
  shelters = [],
  roadClosures = [],
  repairTeams = [],
  mode,
  waterFocus,
  selectedDmaId,
  waterLayers = DEFAULT_WATER_MAP_LAYERS,
  className,
}: MapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LType.Map | null>(null)
  const markersRef = useRef<LType.Layer[]>([])
  const leafletRef = useRef<typeof LType | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const initRef = useRef(false)

  const { language, t } = useI18n()
  const { selection, mapView, selectItem, hoverItem, clearHover } = useGis()
  const apiKey = process.env.NEXT_PUBLIC_WINDY_API_KEY
  const isKo = language === 'ko'

  const severityColors: Record<string, string> = {
    critical: '#ef4444',
    high: '#f97316',
    medium: '#eab308',
    low: '#22c55e',
  }

  const statusColors: Record<string, string> = {
    critical: '#ef4444',
    warning: '#f97316',
    normal: '#22c55e',
    offline: '#64748b',
  }

  const teamStatusColors: Record<string, string> = {
    'on-scene': '#22c55e',
    'en-route': '#3b82f6',
    dispatched: '#eab308',
    responding: '#22c55e',
    pending: '#64748b',
  }

  const pipelineColors: Record<string, string> = {
    critical: '#ef4444',
    warning: '#f97316',
    normal: '#22c55e',
  }

  const createGisDivIcon = useCallback(
    (
      L: typeof LType,
      type: GisMarkerType,
      opts: { color: string; focused?: boolean; dimmed?: boolean }
    ) => {
      const size = opts.focused ? 32 : 28
      return L.divIcon({
        html: gisMarkerToHtml(type, { ...opts, size }),
        className: 'gis-marker-icon-wrap',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      })
    },
    []
  )

  const renderInfraPoints = useCallback(
    (
      L: typeof LType,
      map: LType.Map,
      items: MapPointLayer[],
      type: GisMarkerType,
      defaultColor: string
    ) => {
      items.forEach((item) => {
        const color = statusColors[item.status] || defaultColor
        const marker = L.marker(item.coordinates, {
          icon: createGisDivIcon(L, type, { color }),
        })
          .bindPopup(
            `<strong>${item.label}</strong><br>` +
              (item.meta ? `${item.meta}<br>` : '') +
              `${t('common.status')}: ${item.status}`
          )
          .addTo(map)
        markersRef.current.push(marker)
      })
    },
    [createGisDivIcon, t]
  )

  // 지도 초기화 - Leaflet을 동적으로 import
  useEffect(() => {
    if (!containerRef.current) return
    if (mapRef.current) return // 이미 초기화되었으면 스킵

    const initMap = async () => {
      try {
        // Leaflet 동적 import (클라이언트에서만 실행)
        const L = (await import('leaflet')).default
        leafletRef.current = L

        // Leaflet CSS 동적 로드
        if (!document.querySelector('link[href*="leaflet.css"]')) {
          const link = document.createElement('link')
          link.rel = 'stylesheet'
          link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
          document.head.appendChild(link)
        }

        // 기본 마커 아이콘 수정 (Leaflet 버그 우회)
        delete (L.Icon.Default.prototype as any)._getIconUrl
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
          iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        })

        // 이미 초기화된 맵이 있으면 제거
        if (mapRef.current) {
          mapRef.current.remove()
          mapRef.current = null
        }

        // 컨테이너에 이미 맵이 있는지 확인
        const container = containerRef.current!
        if ((container as any)._leaflet_id) {
          delete (container as any)._leaflet_id
        }

        // 지도 생성 (기본 줌은 좌상단 → 우상단으로 별도 배치)
        const map = L.map(container, {
          center: mapView.center,
          zoom: mapView.zoom,
          attributionControl: true,
          zoomControl: false,
        })

        // OSM 기본 레이어
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map)

        // Windy 레이어 추가
        if (apiKey) {
          try {
            const windLayer = L.tileLayer(
              `https://tiles.windy.com/tiles/v10.0/wind/{z}/{x}/{y}.png?key=${apiKey}`,
              {
                attribution: '&copy; Windy.com',
                opacity: 0.5,
                maxZoom: 15,
              }
            )
            
            const tempLayer = L.tileLayer(
              `https://tiles.windy.com/tiles/v10.0/temp/{z}/{x}/{y}.png?key=${apiKey}`,
              {
                attribution: '&copy; Windy.com',
                opacity: 0.5,
                maxZoom: 15,
              }
            )

            L.control.layers(
              {},
              { [isKo ? '바람' : 'Wind']: windLayer, [isKo ? '온도' : 'Temperature']: tempLayer },
              { position: 'topright' }
            ).addTo(map)
          } catch (e) {
            console.warn('[v0] Windy layer failed:', e)
          }
        }

        L.control.zoom({ position: 'topright' }).addTo(map)

        mapRef.current = map
        setMapReady(true)
      } catch (error) {
        console.error('[v0] Map init error:', error)
      }
    }

    initMap()

    return () => {
      // cleanup하지 않음 - mapRef.current가 null이 되면 안됨
    }
  }, [isKo])

  // 마커 업데이트
  useEffect(() => {
    const L = leafletRef.current
    const map = mapRef.current
    if (!L || !map || !mapReady) return

    // 기존 마커 제거
    markersRef.current.forEach((m) => map.removeLayer(m))
    markersRef.current = []

    if (mode === 'disaster') {
      incidents.forEach((incident) => {
        const color = severityColors[incident.severity] || '#6b7280'
        const focused =
          selection.type === 'incident' && selection.id === incident.id
        const marker = L.marker(incident.coordinates, {
          icon: createGisDivIcon(L, 'incident', { color, focused }),
        })
          .bindPopup(
            `<strong>${pickLocalized(language, incident.title, incident.titleEn)}</strong><br>` +
            `${pickLocalized(language, incident.description ?? '', incident.descriptionEn)}<br>` +
            `${t('common.severity')}: ${incident.severity}`
          )
          .on('click', () => selectItem('incident', incident.id))
          .on('mouseover', () => hoverItem('incident', incident.id))
          .on('mouseout', clearHover)
          .addTo(map)
        markersRef.current.push(marker)
      })

      teams.forEach((team) => {
        const color = teamStatusColors[team.status] || '#6b7280'
        const focused = selection.type === 'team' && selection.id === team.id
        const marker = L.marker(team.coordinates, {
          icon: createGisDivIcon(L, 'team', { color, focused }),
        })
          .bindPopup(
            `<strong>${pickLocalized(language, team.team, team.teamEn)}</strong><br>` +
            `${t('common.status')}: ${team.status}`
          )
          .on('click', () => selectItem('team', team.id))
          .addTo(map)
        markersRef.current.push(marker)
      })

      shelters.forEach((shelter) => {
        const focused = selection.type === 'shelter' && selection.id === shelter.id
        const marker = L.marker(shelter.coordinates, {
          icon: createGisDivIcon(L, 'shelter', { color: '#3b82f6', focused }),
        })
          .bindPopup(
            `<strong>${pickLocalized(language, shelter.name, shelter.nameEn)}</strong><br>` +
            `${isKo ? '수용' : 'Capacity'}: ${shelter.capacity}`
          )
          .addTo(map)
        markersRef.current.push(marker)
      })

      roadClosures.forEach((closure) => {
        const polyline = L.polyline(closure.coordinates, {
          color: '#ef4444',
          weight: 3,
          opacity: 0.8,
          dashArray: '5, 5',
        })
          .bindPopup(
            `<strong>${closure.road}</strong><br>` +
            `${pickLocalized(language, closure.reason, closure.reasonEn)}`
          )
          .addTo(map)
        markersRef.current.push(polyline)
      })
    } else {
      const focus = waterFocus

      if (waterLayers.adminZones) {
        const adminLayer = L.geoJSON(
          adminDistrictGeoJson as GeoJSON.GeoJsonObject,
          {
            style: (feature) => {
              const id = feature?.properties?.district_id as string | undefined
              const selected =
                Boolean(id) &&
                selection.type === 'district' &&
                selection.id === id
              const dimmed = Boolean(focus && !selected)
              return {
                color: selected ? '#fbbf24' : '#94a3b8',
                weight: selected ? 2.5 : 1,
                fillColor: id ? adminDistrictFillColor(id) : '#64748b',
                fillOpacity: dimmed ? 0.05 : selected ? 0.18 : 0.1,
              }
            },
            onEachFeature: (feature, layer) => {
              const p = feature.properties as {
                district_id: string
                name_en: string
                name_ko: string
              }
              const label = isKo ? p.name_ko : p.name_en
              layer.bindPopup(
                `<strong>${label}</strong><br>` +
                  `${isKo ? '행정구역' : 'District'}: ${p.district_id}`
              )
              layer.on('click', () => selectItem('district', p.district_id))
            },
          }
        )
        adminLayer.addTo(map)
        markersRef.current.push(adminLayer)
      }

      const isAlertFocused = (id: string) =>
        focus?.alertId === id ||
        focus?.siblingAlertIds.includes(id) ||
        (selection.type === 'alert' && selection.id === id)

      const isSensorFocused = (id: string) =>
        focus?.sensorIds.includes(id) ?? false

      const isRepairFocused = (id: string) =>
        focus?.repairTeamIds.includes(id) ?? false

      const isPipelineFocused = (pipeline: PipeLine) => {
        if (focus?.pipelineId === pipeline.id) return true
        if (selection.type === 'pipeline' && selection.id === pipeline.id) return true
        if (
          focus &&
          selectedDmaId &&
          pipeline.dmaId === selectedDmaId
        ) {
          return true
        }
        return false
      }

      const isPipelineDimmed = (pipeline: PipeLine) => {
        if (!focus) return false
        return !isPipelineFocused(pipeline)
      }

      if (waterLayers.alerts) alerts.forEach((alert) => {
        const focused = isAlertFocused(alert.id)
        const dimmed = focus && !focused
        const color =
          alert.id === focus?.alertId
            ? '#ef4444'
            : focus?.siblingAlertIds.includes(alert.id)
              ? '#f97316'
              : statusColors[alert.status] || '#6b7280'
        const marker = L.marker(alert.coordinates, {
          icon: createGisDivIcon(L, 'leak', {
            color,
            focused: focused || alert.id === focus?.alertId,
            dimmed,
          }),
        })
          .bindPopup(
            `<strong>${alert.id}</strong><br>` +
            `${alert.pipelineId ? `${isKo ? '배관' : 'Pipe'}: ${alert.pipelineId}<br>` : ''}` +
            `${pickLocalized(language, alert.estimatedCause, alert.estimatedCauseEn)}<br>` +
            `${t('common.location')}: ${pickLocalized(language, alert.district, alert.districtEn)}`
          )
          .on('click', () => selectItem('alert', alert.id))
          .on('mouseover', () => hoverItem('alert', alert.id))
          .on('mouseout', clearHover)
          .addTo(map)
        markersRef.current.push(marker)
      })

      if (waterLayers.sensors) sensors.forEach((sensor) => {
        const focused = isSensorFocused(sensor.id)
        const dimmed = focus && !focused
        const color = statusColors[sensor.status] || '#6b7280'
        const marker = L.marker(sensor.coordinates, {
          icon: createGisDivIcon(L, 'sensor', { color, focused, dimmed }),
        })
          .bindPopup(
            `<strong>${isKo ? '센서' : 'Sensor'} ${sensor.sensorId}</strong><br>` +
            `${sensor.pipelineId ? `${isKo ? '배관' : 'Pipe'}: ${sensor.pipelineId}<br>` : ''}` +
            `${t('water.pressure')}: ${sensor.pressure} bar`
          )
          .on('click', () => selectItem('sensor', sensor.id))
          .on('mouseover', () => hoverItem('sensor', sensor.id))
          .on('mouseout', clearHover)
          .addTo(map)
        markersRef.current.push(marker)
      })

      if (waterLayers.pipes) pipelines.forEach((pipeline) => {
        const focused = isPipelineFocused(pipeline)
        const dimmed = isPipelineDimmed(pipeline)
        const isLeakPipe = focus?.pipelineId === pipeline.id
        const color = pipelineColors[pipeline.status] || '#6b7280'
        const polyline = L.polyline(pipeline.coordinates, {
          color: isLeakPipe ? '#ef4444' : focused ? '#fbbf24' : color,
          weight: isLeakPipe ? 6 : focused ? 5 : 3,
          opacity: dimmed ? 0.2 : 0.9,
        })
          .bindPopup(
            `<strong>${pickLocalized(language, pipeline.name ?? '', pipeline.nameEn)}</strong><br>` +
            `${pipeline.pipeRole ? `${isKo ? '역할' : 'Role'}: ${pipeline.pipeRole}<br>` : ''}` +
            `${pipeline.monitoringStatus ? `${isKo ? '모니터링' : 'Monitoring'}: ${pipeline.monitoringStatus}<br>` : ''}` +
            `${pipeline.dmaId ? `DMA: ${pipeline.dmaId}<br>` : ''}` +
            `${t('common.status')}: ${pipeline.status}`
          )
          .on('click', () => selectItem('pipeline', pipeline.id))
          .addTo(map)
        markersRef.current.push(polyline)
      })

      if (waterLayers.repair) repairTeams.forEach((team) => {
        const focused = isRepairFocused(team.id)
        const dimmed = focus && !focused
        const marker = L.marker(team.coordinates, {
          icon: createGisDivIcon(L, 'repair', {
            color: '#8b5cf6',
            focused,
            dimmed,
          }),
        })
          .bindPopup(
            `<strong>${pickLocalized(language, team.team, team.teamEn)}</strong><br>` +
            `${team.alertId} · ${pickLocalized(language, team.eta, team.etaEn)}<br>` +
            `${t('common.status')}: ${team.status}`
          )
          .on('click', () => selectItem('repair', team.id))
          .on('mouseover', () => hoverItem('repair', team.id))
          .on('mouseout', clearHover)
          .addTo(map)
        markersRef.current.push(marker)
      })

      if (waterLayers.valves) {
        renderInfraPoints(L, map, mapValves, 'valve', '#0ea5e9')
      }
      if (waterLayers.flowMeters) {
        renderInfraPoints(L, map, mapFlowMeters, 'flow-meter', '#14b8a6')
      }
      if (waterLayers.reservoirs) {
        renderInfraPoints(L, map, mapReservoirs, 'reservoir', '#6366f1')
      }
      if (waterLayers.prv) {
        renderInfraPoints(L, map, mapPrvStations, 'prv', '#a855f7')
      }
    }
  }, [incidents, teams, alerts, sensors, pipelines, shelters, roadClosures, repairTeams, mode, mapReady, selection, language, t, isKo, waterFocus, selectedDmaId, waterLayers, selectItem, hoverItem, clearHover, createGisDivIcon, renderInfraPoints])

  const legendTypes: GisMarkerType[] =
    mode === 'water'
      ? ([
          waterLayers.alerts && 'leak',
          waterLayers.sensors && 'sensor',
          waterLayers.repair && 'repair',
          waterLayers.valves && 'valve',
          waterLayers.flowMeters && 'flow-meter',
          waterLayers.reservoirs && 'reservoir',
          waterLayers.prv && 'prv',
        ].filter(Boolean) as GisMarkerType[])
      : ['incident', 'team', 'shelter']

  // 맵 뷰 동기화
  useEffect(() => {
    if (!mapRef.current || !mapReady) return
    mapRef.current.setView(mapView.center, mapView.zoom)
  }, [mapView, mapReady])

  return (
    <div className={cn('relative h-full w-full', className)} style={{ minHeight: '400px' }}>
      <div
        ref={containerRef}
        className="h-full w-full rounded-lg border border-border/30 overflow-hidden"
      />
      {!mapReady && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm rounded-lg">
          <div className="text-center">
            <div className="mb-3 animate-spin rounded-full border-2 border-primary/30 border-t-primary h-8 w-8 mx-auto" />
            <p className="text-sm text-muted-foreground">{isKo ? '지도 로딩 중...' : 'Loading map...'}</p>
          </div>
        </div>
      )}
      {mapReady && (
        <div className="absolute bottom-2 left-2 z-[400] flex flex-col gap-1 rounded-md border border-border/60 bg-card/90 px-2.5 py-2 backdrop-blur-sm pointer-events-none">
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground mb-0.5">
            <GisMapPanelIcon size={12} className="text-primary" />
            <span>{isKo ? '범례' : 'Legend'}</span>
          </div>
          {legendTypes.map((type) => (
            <div key={type} className="flex items-center gap-2 text-[10px] text-foreground/90">
              <span
                className="inline-flex shrink-0 [&_.gis-marker]:!opacity-100"
                dangerouslySetInnerHTML={{
                  __html: gisMarkerToHtml(type, {
                    color:
                      type === 'leak' || type === 'incident'
                        ? '#ef4444'
                        : type === 'sensor'
                          ? '#22c55e'
                          : type === 'repair'
                            ? '#8b5cf6'
                            : type === 'valve'
                              ? '#0ea5e9'
                              : type === 'flow-meter'
                                ? '#14b8a6'
                                : type === 'reservoir'
                                  ? '#6366f1'
                                  : type === 'prv'
                                    ? '#a855f7'
                                    : type === 'team'
                                      ? '#3b82f6'
                                      : '#60a5fa',
                    size: 18,
                  }),
                }}
              />
              <span>{isKo ? GIS_MARKER_LABELS[type].ko : GIS_MARKER_LABELS[type].en}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
