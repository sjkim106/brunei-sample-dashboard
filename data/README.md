# Brunei DMA GIS Sample Dataset

This is a synthetic/demo dataset for GIS visualization and system prototyping. It is not official Brunei government operational data.

Coordinate reference system: EPSG:4326 (WGS84).

Core layers:
- admin_district: Brunei ADM1 boundaries (GADM 4.1) — drawn on GIS as 행정구역 layer
- dma_boundary: legacy DMA metadata (KPI/clusters only; not drawn on GIS map)
- pipe_network: DMA orthogonal pipe tree per zone (`ㄱ`/`ㄴ` segments inside `dma_boundary` bbox)
- flow_meter / pressure_sensor / reservoir / leak_event: snapped onto `pipe_id` geometry
- flow_meter: inlet meter on DMA trunk pipe
- pressure_sensor: on-pipe; alarm_status synced with open leaks on same pipe_id (CRITICAL near leak, WARNING on leak pipe / LEAK_RISK DMA)
- valve: valve points
- prv_station: pressure reducing valve stations
- reservoir: storage/reservoir points
- leak_event: leak event points
- dma_timeseries_hourly: 7-day hourly SCADA-style flow/pressure readings

Recommended GIS styling:
- DMA fill by risk_level or nrw_percent
- Leak symbols by severity
- Pressure sensors by alarm_status
- Flow meters by status
