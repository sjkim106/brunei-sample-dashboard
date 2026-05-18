-- Brunei DMA GIS sample dataset schema (EPSG:4326)
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE dma_boundary (dma_id varchar(50) PRIMARY KEY, dma_name varchar(100), district varchar(100), population integer, connection_count integer, avg_pressure_bar numeric, inflow_mld numeric, nrw_percent numeric, mnf_lps numeric, risk_level varchar(20), last_update timestamptz, geom geometry(Polygon,4326));
CREATE TABLE flow_meter (meter_id varchar(50) PRIMARY KEY, dma_id varchar(50), meter_type varchar(50), diameter_mm integer, current_flow_lps numeric, daily_volume_m3 numeric, status varchar(30), communication varchar(30), last_update timestamptz, geom geometry(Point,4326));
CREATE TABLE pressure_sensor (sensor_id varchar(50) PRIMARY KEY, dma_id varchar(50), pressure_bar numeric, min_pressure_bar numeric, max_pressure_bar numeric, alarm_status varchar(50), telemetry varchar(30), last_update timestamptz, geom geometry(Point,4326));
CREATE TABLE leak_event (leak_id varchar(50) PRIMARY KEY, dma_id varchar(50), severity varchar(20), estimated_loss_m3d numeric, detection_method varchar(50), repair_status varchar(50), pipe_material varchar(20), pipe_diameter_mm integer, start_time timestamptz, geom geometry(Point,4326));
