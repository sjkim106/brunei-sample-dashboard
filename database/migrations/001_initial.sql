-- BRUNEI implementation contract, 2026-10-03.
-- PostgreSQL 16+ / PostGIS 3.x. Design migration; not applied by the UI.
-- No source data, example events, accounts, credentials or permissions are seeded.
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS brunei;
REVOKE ALL ON SCHEMA brunei FROM PUBLIC;
SET LOCAL search_path = brunei, public;

CREATE TABLE agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE,
  name text NOT NULL, parent_id uuid REFERENCES agencies(id), active boolean NOT NULL DEFAULT true,
  CHECK (parent_id IS DISTINCT FROM id)
);
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identity_subject text NOT NULL UNIQUE,
  display_name text NOT NULL, agency_id uuid NOT NULL REFERENCES agencies(id),
  active boolean NOT NULL DEFAULT true, UNIQUE(id, agency_id)
);
CREATE TABLE roles (code text PRIMARY KEY, description text NOT NULL);
CREATE TABLE user_role_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
  role_code text NOT NULL REFERENCES roles(code), agency_id uuid NOT NULL REFERENCES agencies(id),
  granted_by uuid NOT NULL REFERENCES users(id), valid_from timestamptz NOT NULL,
  valid_until timestamptz, CHECK (valid_until IS NULL OR valid_until > valid_from)
);
-- Scope is checked by the authenticated API; no database login roles are created here.

CREATE TABLE source_datasets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE,
  title text NOT NULL, provider text NOT NULL, classification text NOT NULL DEFAULT 'restricted'
    CHECK (classification IN ('public','internal','restricted'))
);
CREATE TABLE source_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), dataset_id uuid NOT NULL REFERENCES source_datasets(id),
  version_label text NOT NULL, sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  object_key text NOT NULL, acquired_at timestamptz NOT NULL, published_at timestamptz,
  mime_type text NOT NULL, page_count integer CHECK (page_count > 0),
  license_note text, redistribution_approved boolean NOT NULL DEFAULT false,
  original_crs text, source_manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(dataset_id, sha256), UNIQUE(id, dataset_id)
);
CREATE TABLE import_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_version_id uuid NOT NULL REFERENCES source_versions(id),
  idempotency_key text NOT NULL, request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'),
  importer_version text NOT NULL, run_mode text NOT NULL CHECK(run_mode IN ('validate_only','commit')), started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_id uuid NOT NULL REFERENCES users(id), UNIQUE(source_version_id, idempotency_key), UNIQUE(id,source_version_id)
);
CREATE TABLE source_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_version_id uuid NOT NULL REFERENCES source_versions(id),
  import_run_id uuid NOT NULL REFERENCES import_runs(id), external_id text NOT NULL,
  record_sha256 text NOT NULL CHECK(record_sha256 ~ '^[0-9a-f]{64}$'),
  source_layer text, source_fid text, source_page integer CHECK(source_page > 0), source_row text,
  raw_object_key text, redacted_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(source_version_id, external_id, record_sha256), UNIQUE(id, source_version_id),
  FOREIGN KEY(import_run_id,source_version_id) REFERENCES import_runs(id,source_version_id)
);
CREATE TABLE import_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), import_run_id uuid NOT NULL UNIQUE REFERENCES import_runs(id),
  finished_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  state text NOT NULL CHECK(state IN ('accepted','quarantined','failed')),
  source_count integer NOT NULL CHECK(source_count >= 0), accepted_count integer NOT NULL CHECK(accepted_count >= 0),
  quarantined_count integer NOT NULL CHECK(quarantined_count >= 0), details jsonb NOT NULL,
  CHECK(source_count = accepted_count + quarantined_count)
);
CREATE TABLE quality_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_record_id uuid NOT NULL REFERENCES source_records(id),
  code text NOT NULL, field_path text, severity text NOT NULL CHECK(severity IN ('info','warning','error')),
  description text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  supersedes_id uuid REFERENCES quality_issues(id), resolution_note text
);

CREATE TABLE time_assertions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  precision text NOT NULL CHECK(precision IN ('unknown','year','month','day','minute','second','range')),
  date_start date, date_end_exclusive date, instant timestamptz, end_instant_exclusive timestamptz,
  time_zone text NOT NULL DEFAULT 'Asia/Brunei' CHECK(time_zone IN ('Asia/Brunei','UTC')),
  raw_text text, source_record_id uuid REFERENCES source_records(id),
  CHECK (
    (precision='unknown' AND date_start IS NULL AND date_end_exclusive IS NULL AND instant IS NULL AND end_instant_exclusive IS NULL)
    OR (precision IN ('year','month','day') AND date_start IS NOT NULL AND date_end_exclusive IS NOT NULL AND date_end_exclusive > date_start AND instant IS NULL AND end_instant_exclusive IS NULL)
    OR (precision IN ('minute','second') AND instant IS NOT NULL AND date_start IS NULL AND date_end_exclusive IS NULL AND end_instant_exclusive IS NULL)
    OR (precision='range' AND (
      (date_start IS NOT NULL AND date_end_exclusive IS NOT NULL AND date_end_exclusive > date_start AND instant IS NULL AND end_instant_exclusive IS NULL)
      OR (instant IS NOT NULL AND end_instant_exclusive IS NOT NULL AND end_instant_exclusive > instant AND date_start IS NULL AND date_end_exclusive IS NULL)))
  ),
  CHECK(precision <> 'day' OR date_end_exclusive = date_start + 1),
  CHECK(precision <> 'month' OR (extract(day FROM date_start)=1 AND date_end_exclusive=(date_start+interval '1 month')::date)),
  CHECK(precision <> 'year' OR (extract(month FROM date_start)=1 AND extract(day FROM date_start)=1 AND date_end_exclusive=(date_start+interval '1 year')::date)),
  CHECK(precision <> 'minute' OR extract(second FROM instant)=0)
);

CREATE TABLE boundary_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_version_id uuid NOT NULL REFERENCES source_versions(id),
  provider text NOT NULL, release_version text NOT NULL, reference_year integer CHECK(reference_year BETWEEN 1800 AND 2200),
  authority_status text NOT NULL CHECK(authority_status IN ('reference','official_verified')),
  expected_districts integer, expected_mukims integer, UNIQUE(source_version_id, release_version)
);
CREATE TABLE administrative_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), boundary_set_id uuid NOT NULL REFERENCES boundary_sets(id),
  source_code text NOT NULL, name text NOT NULL, level smallint NOT NULL CHECK(level IN (1,2)),
  parent_id uuid, parent_level smallint, geometry geometry(MultiPolygon,4326) NOT NULL,
  UNIQUE(id,boundary_set_id,level), UNIQUE(id,boundary_set_id), UNIQUE(boundary_set_id,source_code),
  FOREIGN KEY(parent_id,boundary_set_id,parent_level) REFERENCES administrative_areas(id,boundary_set_id,level),
  CHECK((level=1 AND parent_id IS NULL AND parent_level IS NULL) OR (level=2 AND parent_id IS NOT NULL AND parent_level=1)),
  CHECK(parent_id IS DISTINCT FROM id), CHECK(NOT ST_IsEmpty(geometry) AND ST_IsValid(geometry)),
  CHECK(ST_XMin(Box3D(geometry)) >= -180 AND ST_XMax(Box3D(geometry)) <= 180 AND ST_YMin(Box3D(geometry)) >= -90 AND ST_YMax(Box3D(geometry)) <= 90)
);
CREATE INDEX administrative_areas_geometry_gix ON administrative_areas USING gist(geometry);

CREATE TABLE event_types (
  code text PRIMARY KEY, domain text NOT NULL CHECK(domain IN ('disaster','water')),
  label_ko text NOT NULL, label_en text NOT NULL, taxonomy_version text NOT NULL,
  official_approval_reference text, UNIQUE(code,domain)
);
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), public_id text NOT NULL UNIQUE,
  domain text NOT NULL CHECK(domain IN ('disaster','water')),
  origin text NOT NULL CHECK(origin IN ('manual','external_ingestion','historical_import')),
  data_mode text NOT NULL DEFAULT 'operational' CHECK(data_mode IN ('operational','example')),
  source_record_id uuid REFERENCES source_records(id), created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(id,domain),
  CHECK(origin <> 'historical_import' OR source_record_id IS NOT NULL)
);
CREATE UNIQUE INDEX event_primary_source_once ON events(source_record_id) WHERE source_record_id IS NOT NULL;
CREATE TABLE event_versions (
  event_id uuid NOT NULL REFERENCES events(id), version bigint NOT NULL CHECK(version > 0),
  domain text NOT NULL, type_code text NOT NULL, title text NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  status text NOT NULL CHECK(status IN ('unknown','received','responding','review_pending','closure_pending','closed')),
  occurrence_time_id uuid REFERENCES time_assertions(id), received_at timestamptz, closed_at timestamptz,
  lead_agency_id uuid REFERENCES agencies(id), assignee_id uuid,
  closure_review_id uuid, change_kind text NOT NULL CHECK(change_kind IN ('created','metadata','assignment','transition','correction','closure')),
  reason text NOT NULL CHECK(length(trim(reason)) > 0), actor_id uuid NOT NULL REFERENCES users(id),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(event_id,version),
  FOREIGN KEY(event_id,domain) REFERENCES events(id,domain),
  FOREIGN KEY(type_code,domain) REFERENCES event_types(code,domain),
  FOREIGN KEY(assignee_id,lead_agency_id) REFERENCES users(id,agency_id),
  CHECK(assignee_id IS NULL OR lead_agency_id IS NOT NULL),
  CHECK((status='closed' AND closed_at IS NOT NULL AND closure_review_id IS NOT NULL AND change_kind='closure') OR (status <> 'closed' AND closed_at IS NULL AND closure_review_id IS NULL))
);
CREATE TABLE event_agency_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id),
  agency_id uuid NOT NULL REFERENCES agencies(id), user_id uuid,
  role text NOT NULL CHECK(role IN ('lead','support','reviewer','observer')),
  action text NOT NULL CHECK(action IN ('assigned','released')), reason text NOT NULL,
  actor_id uuid NOT NULL REFERENCES users(id), recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(user_id,agency_id) REFERENCES users(id,agency_id)
);
CREATE TABLE event_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id),
  related_event_id uuid NOT NULL REFERENCES events(id),
  relation text NOT NULL CHECK(relation IN ('recurrence','related','caused_by','possible_duplicate')),
  reason text NOT NULL, reviewed_by uuid NOT NULL REFERENCES users(id), recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  supersedes_id uuid, UNIQUE(id,event_id),
  FOREIGN KEY(supersedes_id,event_id) REFERENCES event_relations(id,event_id), CHECK(event_id <> related_event_id)
);
CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL,
  parent_domain text NOT NULL DEFAULT 'disaster' CHECK(parent_domain='disaster'),
  public_id text NOT NULL UNIQUE, source_record_id uuid REFERENCES source_records(id),
  source_report_number text, created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(id,event_id),
  FOREIGN KEY(event_id,parent_domain) REFERENCES events(id,domain)
);
CREATE UNIQUE INDEX report_primary_source_once ON reports(source_record_id) WHERE source_record_id IS NOT NULL;
CREATE TABLE report_updates (
  report_id uuid NOT NULL, event_id uuid NOT NULL, version bigint NOT NULL CHECK(version > 0),
  kind text NOT NULL CHECK(kind IN ('created','source_outcome','processing','correction')),
  report_type text NOT NULL, reported_time_id uuid REFERENCES time_assertions(id),
  occurrence_time_id uuid REFERENCES time_assertions(id), processed_time_id uuid REFERENCES time_assertions(id),
  place_text text NOT NULL DEFAULT '', damage_summary text NOT NULL DEFAULT '',
  processing_status text NOT NULL CHECK(processing_status IN ('unknown','received','responding','completed')),
  outcome text, dispatch_agency_id uuid REFERENCES agencies(id), dispatch_team_text text,
  source_record_id uuid REFERENCES source_records(id), reason text NOT NULL,
  actor_id uuid NOT NULL REFERENCES users(id), recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(report_id,version), FOREIGN KEY(report_id,event_id) REFERENCES reports(id,event_id),
  CHECK(processing_status <> 'completed' OR (outcome IS NOT NULL AND length(trim(outcome)) > 0)),
  CHECK(kind <> 'source_outcome' OR source_record_id IS NOT NULL)
);
CREATE UNIQUE INDEX report_source_outcome_once ON report_updates(report_id,source_record_id) WHERE kind='source_outcome';
CREATE TABLE event_sources (
  event_id uuid NOT NULL REFERENCES events(id), source_record_id uuid NOT NULL REFERENCES source_records(id),
  field_path text NOT NULL, evidence_note text NOT NULL, PRIMARY KEY(event_id,source_record_id,field_path)
);
CREATE TABLE reference_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), public_id text NOT NULL UNIQUE,
  kind text NOT NULL CHECK(kind IN ('prevention_plan','long_term_case_group','policy','procedure')),
  title text NOT NULL, source_record_id uuid NOT NULL REFERENCES source_records(id), description text NOT NULL,
  source_geometry geometry(Geometry,4326)
);
CREATE TABLE reference_event_links (
  reference_id uuid NOT NULL REFERENCES reference_records(id), event_id uuid NOT NULL REFERENCES events(id),
  rationale text NOT NULL, PRIMARY KEY(reference_id,event_id)
);

CREATE TABLE event_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id), report_id uuid,
  source_record_id uuid REFERENCES source_records(id), raw_place_text text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK(kind IN ('verified_incident','administrative_representative','place_reference','review_candidate','example','unknown')),
  geometry geometry(Geometry,4326), precision_m numeric CHECK(precision_m >= 0),
  evidence text NOT NULL, reviewed_by uuid REFERENCES users(id), supersedes_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(id,event_id),
  FOREIGN KEY(report_id,event_id) REFERENCES reports(id,event_id),
  FOREIGN KEY(supersedes_id,event_id) REFERENCES event_locations(id,event_id),
  CHECK((kind='unknown' AND geometry IS NULL) OR (kind <> 'unknown' AND geometry IS NOT NULL)),
  CHECK(kind <> 'verified_incident' OR reviewed_by IS NOT NULL),
  CHECK(geometry IS NULL OR (NOT ST_IsEmpty(geometry) AND ST_IsValid(geometry) AND ST_XMin(Box3D(geometry)) >= -180 AND ST_XMax(Box3D(geometry)) <= 180 AND ST_YMin(Box3D(geometry)) >= -90 AND ST_YMax(Box3D(geometry)) <= 90))
);
CREATE INDEX event_locations_geometry_gix ON event_locations USING gist(geometry);
CREATE TABLE location_area_assertions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), location_id uuid NOT NULL REFERENCES event_locations(id),
  boundary_set_id uuid NOT NULL REFERENCES boundary_sets(id), district_id uuid, mukim_id uuid,
  district_level smallint NOT NULL DEFAULT 1 CHECK(district_level=1), mukim_level smallint NOT NULL DEFAULT 2 CHECK(mukim_level=2),
  basis text NOT NULL CHECK(basis IN ('source_text','spatial_match','reviewed','ambiguous','unmatched')),
  algorithm_version text, reviewed_by uuid REFERENCES users(id), explanation text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(district_id,boundary_set_id,district_level) REFERENCES administrative_areas(id,boundary_set_id,level),
  FOREIGN KEY(mukim_id,boundary_set_id,mukim_level) REFERENCES administrative_areas(id,boundary_set_id,level),
  CHECK(mukim_id IS NULL OR district_id IS NOT NULL), CHECK(basis <> 'reviewed' OR reviewed_by IS NOT NULL)
);

CREATE TABLE water_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_record_id uuid NOT NULL REFERENCES source_records(id),
  source_code text NOT NULL, name text NOT NULL, geometry geometry(MultiPolygon,4326),
  dma_verified boolean NOT NULL DEFAULT false, verification_evidence text,
  CHECK(NOT dma_verified OR (verification_evidence IS NOT NULL AND length(trim(verification_evidence)) > 0)),
  CHECK(geometry IS NULL OR (NOT ST_IsEmpty(geometry) AND ST_IsValid(geometry)))
);
CREATE INDEX water_zones_geometry_gix ON water_zones USING gist(geometry);
CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_record_id uuid NOT NULL UNIQUE REFERENCES source_records(id),
  kind text NOT NULL CHECK(kind IN ('pipe','connection','valve','hydrant','reservoir','flow_meter','pressure_station','building')),
  source_layer text NOT NULL, source_fid text NOT NULL, source_asset_id text, source_zone_text text,
  geometry geometry(Geometry,4326) NOT NULL, raw_properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  diameter numeric, diameter_unit text, material text, installation_year integer CHECK(installation_year BETWEEN 1800 AND 2200),
  length_m numeric CHECK(length_m >= 0), length_method text,
  CHECK(NOT ST_IsEmpty(geometry) AND ST_IsValid(geometry)),
  CHECK((kind IN ('pipe','connection') AND GeometryType(geometry) IN ('LINESTRING','MULTILINESTRING')) OR
        (kind IN ('valve','hydrant','reservoir','flow_meter','pressure_station') AND GeometryType(geometry)='POINT') OR
        (kind='building' AND GeometryType(geometry) IN ('POLYGON','MULTIPOLYGON'))),
  CHECK(diameter IS NULL OR diameter >= 0), CHECK(length_m IS NULL OR length_method IS NOT NULL)
);
CREATE INDEX assets_geometry_gix ON assets USING gist(geometry);
CREATE TABLE asset_zone_memberships (
  asset_id uuid NOT NULL REFERENCES assets(id), zone_id uuid NOT NULL REFERENCES water_zones(id),
  basis text NOT NULL CHECK(basis IN ('source_label','spatial_intersection','verified_supply')),
  explanation text NOT NULL, reviewed_by uuid REFERENCES users(id),
  PRIMARY KEY(asset_id,zone_id,basis), CHECK(basis <> 'verified_supply' OR reviewed_by IS NOT NULL)
);
CREATE TABLE network_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_version_id uuid NOT NULL REFERENCES source_versions(id),
  version_label text NOT NULL, status text NOT NULL CHECK(status IN ('unverified','reviewed')),
  reviewed_by uuid REFERENCES users(id), CHECK(status <> 'reviewed' OR reviewed_by IS NOT NULL)
);
CREATE TABLE network_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), network_version_id uuid NOT NULL REFERENCES network_versions(id),
  external_id text NOT NULL, geometry geometry(Point,4326) NOT NULL,
  UNIQUE(id,network_version_id), UNIQUE(network_version_id,external_id)
);
CREATE TABLE pipe_topology (
  asset_id uuid NOT NULL REFERENCES assets(id), network_version_id uuid NOT NULL REFERENCES network_versions(id),
  from_node_id uuid NOT NULL, to_node_id uuid NOT NULL, evidence text NOT NULL,
  PRIMARY KEY(asset_id,network_version_id),
  FOREIGN KEY(from_node_id,network_version_id) REFERENCES network_nodes(id,network_version_id),
  FOREIGN KEY(to_node_id,network_version_id) REFERENCES network_nodes(id,network_version_id), CHECK(from_node_id <> to_node_id)
);
CREATE TABLE asset_node_links (
  asset_id uuid NOT NULL REFERENCES assets(id), network_version_id uuid NOT NULL REFERENCES network_versions(id),
  node_id uuid NOT NULL, role text NOT NULL, evidence text NOT NULL,
  PRIMARY KEY(asset_id,network_version_id,node_id), FOREIGN KEY(node_id,network_version_id) REFERENCES network_nodes(id,network_version_id)
);
CREATE TABLE event_asset_links (
  event_id uuid NOT NULL REFERENCES events(id), asset_id uuid NOT NULL REFERENCES assets(id), report_id uuid,
  relation text NOT NULL CHECK(relation IN ('reported','affected','reference','example')),
  evidence text NOT NULL, actor_id uuid NOT NULL REFERENCES users(id),
  PRIMARY KEY(event_id,asset_id,relation), FOREIGN KEY(report_id,event_id) REFERENCES reports(id,event_id)
);

CREATE TABLE media_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), object_key text NOT NULL UNIQUE,
  sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'), mime_type text NOT NULL, size_bytes bigint NOT NULL CHECK(size_bytes >= 0),
  classification text NOT NULL CHECK(classification IN ('public','internal','restricted')),
  privacy_review text NOT NULL CHECK(privacy_review IN ('pending','approved','rejected')),
  source_record_id uuid REFERENCES source_records(id), source_page integer CHECK(source_page > 0),
  crop_box jsonb, captured_time_id uuid REFERENCES time_assertions(id),
  uploaded_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK(classification <> 'public' OR privacy_review='approved')
);
CREATE TABLE media_reviews (
  media_id uuid NOT NULL REFERENCES media_objects(id), version bigint NOT NULL CHECK(version > 0),
  decision text NOT NULL CHECK(decision IN ('approved','rejected')),
  classification text NOT NULL CHECK(classification IN ('public','internal','restricted')),
  reason text NOT NULL CHECK(length(trim(reason)) > 0), reviewer_id uuid NOT NULL REFERENCES users(id),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(media_id,version),
  CHECK(classification <> 'public' OR decision='approved')
);
CREATE TABLE event_media_links (
  event_id uuid NOT NULL REFERENCES events(id), media_id uuid NOT NULL REFERENCES media_objects(id), report_id uuid,
  relationship text NOT NULL CHECK(relationship IN ('direct','group_reference','historical_reference','evidence')),
  rationale text NOT NULL, PRIMARY KEY(event_id,media_id,relationship),
  FOREIGN KEY(report_id,event_id) REFERENCES reports(id,event_id), UNIQUE(event_id,media_id)
);
CREATE TABLE impact_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id),
  reference_time_id uuid REFERENCES time_assertions(id), region_text text NOT NULL DEFAULT '',
  source_record_id uuid REFERENCES source_records(id), review_state text NOT NULL CHECK(review_state IN ('unconfirmed','provisional','verified','conflicting')),
  supersedes_id uuid, reason text NOT NULL, actor_id uuid NOT NULL REFERENCES users(id),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(id,event_id),
  FOREIGN KEY(supersedes_id,event_id) REFERENCES impact_snapshots(id,event_id)
);
CREATE TABLE impact_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), snapshot_id uuid NOT NULL REFERENCES impact_snapshots(id),
  metric_code text NOT NULL, unit_code text NOT NULL, value numeric, value_known boolean NOT NULL,
  qualifier text NOT NULL CHECK(qualifier IN ('exact','approximate','more_than','less_than','unknown')),
  scope_description text NOT NULL, claim_group text, source_record_id uuid REFERENCES source_records(id),
  CHECK((value_known AND value IS NOT NULL AND value >= 0 AND value NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric)) OR (NOT value_known AND value IS NULL)),
  CHECK(value_known OR qualifier='unknown')
);

CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id), report_id uuid,
  title text NOT NULL, required_for_closure boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(id,event_id), FOREIGN KEY(report_id,event_id) REFERENCES reports(id,event_id)
);
CREATE TABLE task_updates (
  task_id uuid NOT NULL, event_id uuid NOT NULL, version bigint NOT NULL CHECK(version > 0),
  status text NOT NULL CHECK(status IN ('pending','in_progress','submitted','completed','waived')),
  agency_id uuid REFERENCES agencies(id), assignee_id uuid, due_at timestamptz,
  result text, reason text NOT NULL, reviewed_by uuid REFERENCES users(id),
  actor_id uuid NOT NULL REFERENCES users(id), recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(task_id,version), FOREIGN KEY(task_id,event_id) REFERENCES tasks(id,event_id),
  FOREIGN KEY(assignee_id,agency_id) REFERENCES users(id,agency_id),
  CHECK(assignee_id IS NULL OR agency_id IS NOT NULL),
  CHECK(status NOT IN ('completed','waived') OR (reviewed_by IS NOT NULL AND result IS NOT NULL AND length(trim(result)) > 0))
);
CREATE TABLE event_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id), report_id uuid, task_id uuid,
  record_kind text NOT NULL CHECK(record_kind IN ('documented_history','operational_action')),
  source_record_id uuid REFERENCES source_records(id), action_time_id uuid REFERENCES time_assertions(id),
  title text NOT NULL, narrative text NOT NULL, agency_id uuid REFERENCES agencies(id), source_agency_text text,
  source_status text NOT NULL DEFAULT 'unknown' CHECK(source_status IN ('unknown','reported','pending','proposed','completed')),
  actor_id uuid NOT NULL REFERENCES users(id), recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  supersedes_id uuid, UNIQUE(id,event_id), FOREIGN KEY(report_id,event_id) REFERENCES reports(id,event_id),
  FOREIGN KEY(task_id,event_id) REFERENCES tasks(id,event_id), FOREIGN KEY(supersedes_id,event_id) REFERENCES event_actions(id,event_id),
  CHECK(record_kind <> 'documented_history' OR source_record_id IS NOT NULL)
);
CREATE UNIQUE INDEX event_action_source_once ON event_actions(event_id,source_record_id) WHERE source_record_id IS NOT NULL AND supersedes_id IS NULL;

CREATE TABLE sop_templates (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, title text NOT NULL);
CREATE TABLE sop_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), template_id uuid NOT NULL REFERENCES sop_templates(id),
  version integer NOT NULL CHECK(version > 0), status text NOT NULL CHECK(status IN ('draft','approved')),
  approved_by uuid REFERENCES users(id), approved_at timestamptz, source_record_id uuid REFERENCES source_records(id),
  definition_sha256 text NOT NULL CHECK(definition_sha256 ~ '^[0-9a-f]{64}$'), UNIQUE(template_id,version),
  CHECK(status <> 'approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);
CREATE TABLE sop_step_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sop_version_id uuid NOT NULL REFERENCES sop_versions(id),
  step_key text NOT NULL, position integer NOT NULL CHECK(position > 0), title text NOT NULL,
  instructions text NOT NULL, required_for_closure boolean NOT NULL DEFAULT true,
  required_checks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(required_checks)='array'),
  minimum_evidence integer NOT NULL DEFAULT 1 CHECK(minimum_evidence >= 0),
  UNIQUE(id,sop_version_id), UNIQUE(sop_version_id,step_key), UNIQUE(sop_version_id,position)
);
CREATE TABLE sop_dependencies (
  sop_version_id uuid NOT NULL REFERENCES sop_versions(id), step_id uuid NOT NULL, predecessor_id uuid NOT NULL,
  PRIMARY KEY(step_id,predecessor_id), FOREIGN KEY(step_id,sop_version_id) REFERENCES sop_step_definitions(id,sop_version_id),
  FOREIGN KEY(predecessor_id,sop_version_id) REFERENCES sop_step_definitions(id,sop_version_id), CHECK(step_id <> predecessor_id)
);
CREATE TABLE sop_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id),
  sop_version_id uuid NOT NULL REFERENCES sop_versions(id), reason text NOT NULL,
  started_by uuid NOT NULL REFERENCES users(id), started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(id,event_id,sop_version_id), UNIQUE(id,event_id)
);
CREATE TABLE sop_run_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), run_id uuid NOT NULL, event_id uuid NOT NULL,
  sop_version_id uuid NOT NULL, definition_id uuid NOT NULL,
  UNIQUE(id,event_id), UNIQUE(run_id,definition_id),
  FOREIGN KEY(run_id,event_id,sop_version_id) REFERENCES sop_runs(id,event_id,sop_version_id),
  FOREIGN KEY(definition_id,sop_version_id) REFERENCES sop_step_definitions(id,sop_version_id)
);
CREATE TABLE sop_step_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), step_id uuid NOT NULL, event_id uuid NOT NULL,
  version bigint NOT NULL CHECK(version > 0),
  status text NOT NULL CHECK(status IN ('in_progress','submitted','revision_requested','completed','waived')),
  result text, checks jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(checks)='object'),
  reviewed_submission_id uuid, reason text NOT NULL, actor_id uuid NOT NULL REFERENCES users(id),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(step_id,version), UNIQUE(id,step_id,event_id), UNIQUE(id,event_id),
  FOREIGN KEY(step_id,event_id) REFERENCES sop_run_steps(id,event_id),
  FOREIGN KEY(reviewed_submission_id,step_id,event_id) REFERENCES sop_step_updates(id,step_id,event_id),
  CHECK((status IN ('completed','revision_requested') AND reviewed_submission_id IS NOT NULL) OR (status NOT IN ('completed','revision_requested') AND reviewed_submission_id IS NULL)),
  CHECK(status NOT IN ('submitted','waived') OR (result IS NOT NULL AND length(trim(result)) > 0))
);
CREATE TABLE sop_submission_evidence (
  update_id uuid NOT NULL, event_id uuid NOT NULL, media_id uuid NOT NULL,
  PRIMARY KEY(update_id,media_id), FOREIGN KEY(update_id,event_id) REFERENCES sop_step_updates(id,event_id),
  FOREIGN KEY(event_id,media_id) REFERENCES event_media_links(event_id,media_id)
);
CREATE TABLE step_task_links (
  step_id uuid NOT NULL, task_id uuid NOT NULL, event_id uuid NOT NULL,
  PRIMARY KEY(step_id,task_id), FOREIGN KEY(step_id,event_id) REFERENCES sop_run_steps(id,event_id),
  FOREIGN KEY(task_id,event_id) REFERENCES tasks(id,event_id)
);
CREATE TABLE closure_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id),
  based_on_event_version bigint NOT NULL, decision text NOT NULL CHECK(decision IN ('approved','rejected')),
  rationale text NOT NULL CHECK(length(trim(rationale)) > 0), remaining_report_disposition text NOT NULL,
  reviewer_id uuid NOT NULL REFERENCES users(id), reviewed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(id,event_id), FOREIGN KEY(event_id,based_on_event_version) REFERENCES event_versions(event_id,version)
);
ALTER TABLE event_versions ADD CONSTRAINT event_closure_same_event_fk
  FOREIGN KEY(closure_review_id,event_id) REFERENCES closure_reviews(id,event_id);

CREATE TABLE rivers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL, geometry geometry(MultiLineString,4326));
CREATE TABLE observation_stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, name text NOT NULL,
  river_id uuid REFERENCES rivers(id), geometry geometry(Point,4326),
  data_mode text NOT NULL CHECK(data_mode IN ('operational','example')), source_record_id uuid REFERENCES source_records(id)
);
CREATE TABLE units (code text PRIMARY KEY, dimension text NOT NULL, symbol text NOT NULL, UNIQUE(code,dimension));
CREATE TABLE measurement_parameters (code text PRIMARY KEY, dimension text NOT NULL, definition text NOT NULL, UNIQUE(code,dimension));
CREATE TABLE sensors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), external_id text NOT NULL UNIQUE, sensor_type text NOT NULL,
  owner_agency_id uuid REFERENCES agencies(id), data_mode text NOT NULL CHECK(data_mode IN ('operational','example')),
  source_record_id uuid REFERENCES source_records(id)
);
CREATE TABLE sensor_installations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sensor_id uuid NOT NULL REFERENCES sensors(id),
  station_id uuid REFERENCES observation_stations(id), asset_id uuid REFERENCES assets(id),
  network_version_id uuid, node_id uuid, geometry geometry(Point,4326),
  valid_from timestamptz, valid_until timestamptz, verification text NOT NULL CHECK(verification IN ('unverified','verified','example')),
  evidence text, FOREIGN KEY(node_id,network_version_id) REFERENCES network_nodes(id,network_version_id),
  CHECK((node_id IS NULL) = (network_version_id IS NULL)), CHECK(valid_until IS NULL OR (valid_from IS NOT NULL AND valid_until > valid_from))
);
CREATE TABLE sensor_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), installation_id uuid NOT NULL REFERENCES sensor_installations(id),
  parameter_code text NOT NULL, dimension text NOT NULL, unit_code text NOT NULL,
  datum_reference text, expected_interval_seconds integer CHECK(expected_interval_seconds > 0),
  FOREIGN KEY(parameter_code,dimension) REFERENCES measurement_parameters(code,dimension), FOREIGN KEY(unit_code,dimension) REFERENCES units(code,dimension),
  UNIQUE(id,unit_code), CHECK(parameter_code <> 'water_level' OR datum_reference IS NOT NULL)
);
CREATE TABLE observation_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), channel_id uuid NOT NULL REFERENCES sensor_channels(id),
  observed_at timestamptz NOT NULL, UNIQUE(channel_id,observed_at), UNIQUE(id,channel_id)
);
CREATE TABLE observation_revisions (
  observation_id uuid NOT NULL, channel_id uuid NOT NULL, version bigint NOT NULL CHECK(version > 0),
  unit_code text NOT NULL, value numeric, raw_value text, raw_unit text,
  quality text NOT NULL CHECK(quality IN ('valid','suspect','missing','rejected')),
  source_record_id uuid NOT NULL REFERENCES source_records(id), received_at timestamptz NOT NULL,
  reason text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(observation_id,version), FOREIGN KEY(observation_id,channel_id) REFERENCES observation_keys(id,channel_id),
  FOREIGN KEY(channel_id,unit_code) REFERENCES sensor_channels(id,unit_code),
  CHECK((quality IN ('missing','rejected') AND value IS NULL) OR (quality IN ('valid','suspect') AND value IS NOT NULL AND value NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric)))
);
CREATE TABLE forecast_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider text NOT NULL, model text NOT NULL,
  issued_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
  source_version_id uuid NOT NULL REFERENCES source_versions(id), UNIQUE(provider,model,issued_at,source_version_id)
);
CREATE TABLE forecast_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), run_id uuid NOT NULL REFERENCES forecast_runs(id),
  station_id uuid NOT NULL REFERENCES observation_stations(id), parameter_code text NOT NULL, dimension text NOT NULL, unit_code text NOT NULL,
  product text NOT NULL CHECK(product IN ('model_current','hourly','daily')),
  valid_from timestamptz NOT NULL, valid_until timestamptz NOT NULL, value numeric,
  statistic text NOT NULL CHECK(statistic IN ('instant','mean','minimum','maximum','sum','probability')),
  FOREIGN KEY(parameter_code,dimension) REFERENCES measurement_parameters(code,dimension), FOREIGN KEY(unit_code,dimension) REFERENCES units(code,dimension),
  UNIQUE(run_id,station_id,parameter_code,statistic,valid_from), CHECK(valid_until > valid_from),
  CHECK(value IS NULL OR value NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric))
);

CREATE TABLE leak_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_record_id uuid NOT NULL UNIQUE REFERENCES source_records(id),
  original_id text NOT NULL, zone_text text, asset_id uuid REFERENCES assets(id), geometry geometry(Point,4326),
  detected_time_id uuid REFERENCES time_assertions(id), repaired_time_id uuid REFERENCES time_assertions(id),
  actual_start_time_id uuid REFERENCES time_assertions(id), actual_end_time_id uuid REFERENCES time_assertions(id),
  raw_repair_status text, interpreted_status text NOT NULL CHECK(interpreted_status IN ('pending','repaired','unknown')),
  raw_properties jsonb NOT NULL, date_status_conflict boolean NOT NULL DEFAULT false
);
CREATE TABLE leak_event_links (
  leak_id uuid NOT NULL REFERENCES leak_history(id), event_id uuid NOT NULL,
  event_domain text NOT NULL DEFAULT 'water' CHECK(event_domain='water'),
  rationale text NOT NULL, reviewed_by uuid NOT NULL REFERENCES users(id), recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(leak_id,event_id), FOREIGN KEY(event_id,event_domain) REFERENCES events(id,domain)
);
CREATE TABLE leak_training_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), zone_id uuid REFERENCES water_zones(id), channel_id uuid REFERENCES sensor_channels(id),
  interval_start timestamptz NOT NULL, interval_end timestamptz NOT NULL,
  label text NOT NULL CHECK(label IN ('confirmed_leak','confirmed_normal','unknown')),
  value smallint, evidence_record_id uuid REFERENCES source_records(id), reviewed_by uuid REFERENCES users(id),
  mapping_verified boolean NOT NULL DEFAULT false, source_observations_operational boolean NOT NULL DEFAULT false,
  explanation text NOT NULL, supersedes_id uuid REFERENCES leak_training_labels(id),
  CHECK(num_nonnulls(zone_id,channel_id)=1), CHECK(interval_end=interval_start+interval '15 minutes'),
  CHECK(mod(extract(epoch FROM interval_start)::numeric,900)=0),
  CHECK((label='unknown' AND value IS NULL) OR (label='confirmed_leak' AND value IS NOT NULL AND value=1) OR (label='confirmed_normal' AND value IS NOT NULL AND value=0)),
  CHECK(label='unknown' OR (evidence_record_id IS NOT NULL AND reviewed_by IS NOT NULL AND mapping_verified AND source_observations_operational))
);
CREATE TABLE analysis_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, version text NOT NULL,
  artifact_sha256 text NOT NULL CHECK(artifact_sha256 ~ '^[0-9a-f]{64}$'),
  probability_validated boolean NOT NULL DEFAULT false, validation_source_record_id uuid REFERENCES source_records(id),
  UNIQUE(name,version), UNIQUE(id,probability_validated), CHECK(NOT probability_validated OR validation_source_record_id IS NOT NULL)
);
CREATE TABLE analysis_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), model_id uuid NOT NULL REFERENCES analysis_models(id),
  zone_id uuid REFERENCES water_zones(id), channel_id uuid REFERENCES sensor_channels(id),
  reference_at timestamptz NOT NULL, target_from timestamptz NOT NULL, target_until timestamptz NOT NULL,
  metric text NOT NULL CHECK(metric IN ('anomaly_score','leak_probability')),
  value numeric, availability text NOT NULL CHECK(availability IN ('available','insufficient_data','failed')),
  requires_probability_validation boolean, input_snapshot jsonb NOT NULL,
  FOREIGN KEY(model_id,requires_probability_validation) REFERENCES analysis_models(id,probability_validated),
  CHECK(num_nonnulls(zone_id,channel_id)=1), CHECK(target_until > target_from),
  CHECK((metric='leak_probability' AND requires_probability_validation IS TRUE) OR (metric='anomaly_score' AND requires_probability_validation IS NULL)),
  CHECK((availability='available' AND value IS NOT NULL AND value NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric)) OR (availability <> 'available' AND value IS NULL)),
  CHECK(metric <> 'leak_probability' OR value BETWEEN 0 AND 1)
);

CREATE TABLE command_dedup (
  actor_id uuid NOT NULL REFERENCES users(id), route text NOT NULL, idempotency_key text NOT NULL,
  request_sha256 text NOT NULL CHECK(request_sha256 ~ '^[0-9a-f]{64}$'), command_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  response_status integer NOT NULL CHECK(response_status BETWEEN 200 AND 299), response_redacted jsonb NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(actor_id,route,idempotency_key)
);
CREATE TABLE query_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL REFERENCES users(id),
  filters jsonb NOT NULL, scope_sha256 text NOT NULL CHECK(scope_sha256 ~ '^[0-9a-f]{64}$'), as_of timestamptz NOT NULL,
  source_version_ids uuid[] NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK(expires_at > created_at)
);
CREATE TABLE audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, command_id uuid NOT NULL,
  actor_id uuid REFERENCES users(id), event_id uuid REFERENCES events(id),
  entity_type text NOT NULL, entity_id text NOT NULL, operation text NOT NULL, reason text NOT NULL,
  previous_version bigint, new_version bigint, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  changes_redacted jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), command_id uuid NOT NULL, event_id uuid REFERENCES events(id),
  topic text NOT NULL, payload_redacted jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(command_id,topic)
);
CREATE TABLE outbox_delivery_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), outbox_id uuid NOT NULL REFERENCES outbox_events(id),
  attempt integer NOT NULL CHECK(attempt > 0), result text NOT NULL CHECK(result IN ('delivered','failed')),
  attempted_at timestamptz NOT NULL DEFAULT clock_timestamp(), provider_receipt text, error_code text,
  UNIQUE(outbox_id,attempt)
);

-- Current projections never overwrite source or prior revisions.
CREATE VIEW current_events AS
 SELECT e.*,v.version,v.type_code,v.title,v.description,v.status,v.occurrence_time_id,v.received_at,v.closed_at,
        v.lead_agency_id,v.assignee_id,v.recorded_at AS updated_at
 FROM events e JOIN LATERAL (SELECT * FROM event_versions WHERE event_id=e.id ORDER BY version DESC LIMIT 1) v ON true;
CREATE VIEW current_reports AS
 SELECT r.*,u.version,u.report_type,u.reported_time_id,u.occurrence_time_id,u.processed_time_id,
        u.place_text,u.damage_summary,u.processing_status,u.outcome,u.dispatch_agency_id,u.dispatch_team_text
 FROM reports r JOIN LATERAL (SELECT * FROM report_updates WHERE report_id=r.id ORDER BY version DESC LIMIT 1) u ON true;
CREATE VIEW current_tasks AS
 SELECT t.*,u.version,u.status,u.agency_id,u.assignee_id,u.due_at,u.result
 FROM tasks t LEFT JOIN LATERAL (SELECT * FROM task_updates WHERE task_id=t.id ORDER BY version DESC LIMIT 1) u ON true;
CREATE VIEW current_sop_steps AS
 SELECT s.*,d.required_for_closure,u.version,u.status,u.id AS update_id
 FROM sop_run_steps s JOIN sop_step_definitions d ON d.id=s.definition_id
 LEFT JOIN LATERAL (SELECT * FROM sop_step_updates WHERE step_id=s.id ORDER BY version DESC LIMIT 1) u ON true;
CREATE VIEW current_media AS
 SELECT m.id,m.object_key,m.sha256,m.mime_type,m.size_bytes,m.source_record_id,m.source_page,
        coalesce(r.version,0) AS version, coalesce(r.classification,m.classification) AS classification,
        coalesce(r.decision,m.privacy_review) AS privacy_review
 FROM media_objects m LEFT JOIN LATERAL (SELECT * FROM media_reviews WHERE media_id=m.id ORDER BY version DESC LIMIT 1) r ON true;
CREATE VIEW current_observations AS
 SELECT k.*,v.version,v.unit_code,v.value,v.quality,v.received_at
 FROM observation_keys k JOIN LATERAL (SELECT * FROM observation_revisions WHERE observation_id=k.id ORDER BY version DESC LIMIT 1) v ON true;
CREATE VIEW historical_event_counts AS
 SELECT e.id AS event_id,
   (SELECT count(*) FROM reports r WHERE r.event_id=e.id) AS reports,
   (SELECT count(*) FROM event_actions a WHERE a.event_id=e.id AND a.record_kind='documented_history' AND a.supersedes_id IS NULL) AS source_event_actions,
   (SELECT count(DISTINCT u.report_id) FROM report_updates u WHERE u.event_id=e.id AND u.kind='source_outcome') AS source_report_outcomes
 FROM events e WHERE e.origin='historical_import' AND e.data_mode='operational';
CREATE INDEX events_origin_mode_idx ON events(origin,data_mode,created_at,id);
CREATE INDEX reports_event_idx ON reports(event_id,id);
CREATE INDEX actions_event_idx ON event_actions(event_id,recorded_at,id);
CREATE INDEX observations_channel_time_idx ON observation_keys(channel_id,observed_at,id);
CREATE INDEX audit_events_event_idx ON audit_events(event_id,recorded_at,id);

-- All event-scoped mutations lock the parent first. Closure and concurrent task creation serialize.
CREATE FUNCTION lock_parent_event() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
BEGIN
  PERFORM 1 FROM brunei.events WHERE id=NEW.event_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'event_not_found' USING ERRCODE='23503'; END IF;
  RETURN NEW;
END; $$;
CREATE FUNCTION append_version() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE entity uuid; latest bigint;
BEGIN
  entity := (to_jsonb(NEW)->>TG_ARGV[0])::uuid;
  EXECUTE format('SELECT 1 FROM brunei.%I WHERE id=$1 FOR UPDATE', TG_ARGV[1]) USING entity;
  EXECUTE format('SELECT coalesce(max(version),0) FROM brunei.%I WHERE %I=$1',TG_TABLE_NAME,TG_ARGV[0]) INTO latest USING entity;
  IF NEW.version <> latest+1 THEN RAISE EXCEPTION 'version_conflict expected %, supplied %',latest+1,NEW.version USING ERRCODE='40001'; END IF;
  RETURN NEW;
END; $$;
CREATE FUNCTION reject_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
BEGIN RAISE EXCEPTION 'append_only: %.%',TG_TABLE_SCHEMA,TG_TABLE_NAME USING ERRCODE='55000'; END; $$;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['reports','event_versions','report_updates','event_agency_assignments','event_relations','event_sources','reference_event_links','event_locations','event_asset_links','event_media_links','impact_snapshots','tasks','task_updates','event_actions','sop_runs','sop_run_steps','sop_step_updates','sop_submission_evidence','step_task_links','closure_reviews','leak_event_links'] LOOP
  EXECUTE format('CREATE TRIGGER a_parent_lock BEFORE INSERT ON brunei.%I FOR EACH ROW EXECUTE FUNCTION brunei.lock_parent_event()',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['source_versions','import_runs','source_records','import_results','quality_issues','time_assertions','boundary_sets','administrative_areas','water_zones','assets','asset_zone_memberships','network_versions','network_nodes','pipe_topology','asset_node_links','event_asset_links','events','event_versions','event_agency_assignments','event_relations','reports','report_updates','event_sources','reference_records','reference_event_links','event_locations','location_area_assertions','media_objects','media_reviews','event_media_links','impact_snapshots','impact_items','tasks','task_updates','event_actions','sop_versions','sop_step_definitions','sop_dependencies','sop_runs','sop_run_steps','sop_step_updates','sop_submission_evidence','step_task_links','closure_reviews','rivers','observation_stations','sensors','sensor_installations','sensor_channels','observation_keys','observation_revisions','forecast_runs','forecast_values','leak_history','leak_event_links','leak_training_labels','analysis_models','analysis_results','command_dedup','query_snapshots','audit_events','outbox_events','outbox_delivery_attempts'] LOOP
  EXECUTE format('CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON brunei.%I FOR EACH ROW EXECUTE FUNCTION brunei.reject_mutation()',t);
 END LOOP;
END; $$;
CREATE TRIGGER b_event_version BEFORE INSERT ON event_versions FOR EACH ROW EXECUTE FUNCTION append_version('event_id','events');
CREATE TRIGGER b_report_version BEFORE INSERT ON report_updates FOR EACH ROW EXECUTE FUNCTION append_version('report_id','reports');
CREATE TRIGGER b_task_version BEFORE INSERT ON task_updates FOR EACH ROW EXECUTE FUNCTION append_version('task_id','tasks');
CREATE TRIGGER b_step_version BEFORE INSERT ON sop_step_updates FOR EACH ROW EXECUTE FUNCTION append_version('step_id','sop_run_steps');
CREATE TRIGGER b_media_version BEFORE INSERT ON media_reviews FOR EACH ROW EXECUTE FUNCTION append_version('media_id','media_objects');
CREATE TRIGGER b_observation_version BEFORE INSERT ON observation_revisions FOR EACH ROW EXECUTE FUNCTION append_version('observation_id','observation_keys');

CREATE FUNCTION check_report_times() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE reported time_assertions; processed time_assertions;
BEGIN
 IF NEW.kind='processing' AND EXISTS(SELECT 1 FROM brunei.current_events WHERE id=NEW.event_id AND status='closed') THEN
  RAISE EXCEPTION 'closed_event_report_requires_correction_or_related_event' USING ERRCODE='23514'; END IF;
 SELECT * INTO reported FROM brunei.time_assertions WHERE id=NEW.reported_time_id;
 SELECT * INTO processed FROM brunei.time_assertions WHERE id=NEW.processed_time_id;
 IF reported.instant IS NOT NULL AND processed.instant IS NOT NULL AND processed.instant < reported.instant THEN
  RAISE EXCEPTION 'report_processing_precedes_receipt' USING ERRCODE='23514';
 END IF;
 -- Partial dates and raw conflicts require review, never invented timestamps.
 RETURN NEW;
END; $$;
CREATE TRIGGER c_report_times BEFORE INSERT ON report_updates FOR EACH ROW EXECUTE FUNCTION check_report_times();
CREATE FUNCTION check_area_parent() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
BEGIN
 IF NEW.mukim_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM brunei.administrative_areas WHERE id=NEW.mukim_id AND parent_id=NEW.district_id AND boundary_set_id=NEW.boundary_set_id) THEN
  RAISE EXCEPTION 'mukim_district_mismatch' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER area_parent BEFORE INSERT ON location_area_assertions FOR EACH ROW EXECUTE FUNCTION check_area_parent();
CREATE FUNCTION check_pipe_kind() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM brunei.assets WHERE id=NEW.asset_id AND kind IN ('pipe','connection')) THEN
  RAISE EXCEPTION 'topology_requires_pipe_asset' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER pipe_kind BEFORE INSERT ON pipe_topology FOR EACH ROW EXECUTE FUNCTION check_pipe_kind();

-- Strictly increasing definition positions make dependency cycles impossible.
CREATE FUNCTION check_sop_dependency() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE predecessor_position integer; step_position integer;
BEGIN
 SELECT position INTO predecessor_position FROM brunei.sop_step_definitions WHERE id=NEW.predecessor_id;
 SELECT position INTO step_position FROM brunei.sop_step_definitions WHERE id=NEW.step_id;
 IF predecessor_position >= step_position THEN RAISE EXCEPTION 'sop_dependency_order' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER sop_dependency BEFORE INSERT ON sop_dependencies FOR EACH ROW EXECUTE FUNCTION check_sop_dependency();
CREATE FUNCTION initialize_sop_run() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
BEGIN
 PERFORM 1 FROM brunei.sop_versions WHERE id=NEW.sop_version_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM brunei.sop_versions WHERE id=NEW.sop_version_id AND status='approved') THEN
  RAISE EXCEPTION 'sop_version_not_approved' USING ERRCODE='23514';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM brunei.sop_step_definitions WHERE sop_version_id=NEW.sop_version_id) THEN
  RAISE EXCEPTION 'sop_has_no_steps' USING ERRCODE='23514';
 END IF;
 INSERT INTO brunei.sop_run_steps(run_id,event_id,sop_version_id,definition_id)
 SELECT NEW.id,NEW.event_id,NEW.sop_version_id,id FROM brunei.sop_step_definitions WHERE sop_version_id=NEW.sop_version_id;
 RETURN NEW;
END; $$;
CREATE TRIGGER sop_run_initialize AFTER INSERT ON sop_runs FOR EACH ROW EXECUTE FUNCTION initialize_sop_run();
CREATE FUNCTION check_sop_update() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE step sop_run_steps; definition sop_step_definitions; submission sop_step_updates; previous sop_step_updates; check_key text;
BEGIN
 SELECT * INTO step FROM brunei.sop_run_steps WHERE id=NEW.step_id;
 SELECT * INTO definition FROM brunei.sop_step_definitions WHERE id=step.definition_id;
 SELECT * INTO previous FROM brunei.sop_step_updates WHERE step_id=NEW.step_id AND version < NEW.version ORDER BY version DESC LIMIT 1;
 IF NEW.status IN ('in_progress','submitted') AND EXISTS (
  SELECT 1 FROM brunei.sop_dependencies d JOIN brunei.current_sop_steps p ON p.run_id=step.run_id AND p.definition_id=d.predecessor_id
  WHERE d.step_id=step.definition_id AND (p.status IS NULL OR p.status NOT IN ('completed','waived'))
 ) THEN RAISE EXCEPTION 'sop_predecessor_incomplete' USING ERRCODE='23514'; END IF;
 IF NEW.status='submitted' THEN
  IF previous.status IS DISTINCT FROM 'in_progress' THEN RAISE EXCEPTION 'sop_not_started' USING ERRCODE='23514'; END IF;
  FOR check_key IN SELECT jsonb_array_elements_text(definition.required_checks) LOOP
   IF (NEW.checks->check_key) IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'sop_required_check_missing: %',check_key USING ERRCODE='23514'; END IF;
  END LOOP;
  IF (SELECT count(*) FROM brunei.sop_submission_evidence WHERE update_id=NEW.id) < definition.minimum_evidence THEN
   RAISE EXCEPTION 'sop_evidence_missing' USING ERRCODE='23514';
  END IF;
 END IF;
 IF NEW.status IN ('completed','revision_requested') THEN
  SELECT * INTO submission FROM brunei.sop_step_updates WHERE id=NEW.reviewed_submission_id;
  IF previous.id IS DISTINCT FROM submission.id OR submission.status IS DISTINCT FROM 'submitted' THEN
   RAISE EXCEPTION 'sop_review_requires_current_submission' USING ERRCODE='23514'; END IF;
  IF submission.actor_id=NEW.actor_id THEN RAISE EXCEPTION 'sop_self_review_forbidden' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.status='in_progress' AND previous.status IS NOT NULL AND previous.status NOT IN ('revision_requested') THEN
  RAISE EXCEPTION 'sop_invalid_start_transition' USING ERRCODE='23514';
 END IF;
 IF previous.status IN ('completed','waived') THEN RAISE EXCEPTION 'sop_terminal_step' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
-- Deferred so evidence links can be inserted in the same transaction after submission.
CREATE CONSTRAINT TRIGGER sop_update_rules AFTER INSERT ON sop_step_updates DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_sop_update();

CREATE FUNCTION check_event_version() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE origin_value text; previous_status text; review closure_reviews;
BEGIN
 SELECT origin INTO origin_value FROM brunei.events WHERE id=NEW.event_id;
 SELECT status INTO previous_status FROM brunei.event_versions WHERE event_id=NEW.event_id AND version=NEW.version-1;
 IF (NEW.version=1) <> (NEW.change_kind='created') THEN
  RAISE EXCEPTION 'event_initial_revision_kind' USING ERRCODE='23514'; END IF;
 IF NEW.version=1 AND origin_value <> 'historical_import' AND NEW.status <> 'received' THEN
  RAISE EXCEPTION 'new_event_starts_received' USING ERRCODE='23514'; END IF;
 IF previous_status IS NOT NULL AND NEW.status <> previous_status AND NOT (
  (previous_status='unknown' AND NEW.status IN ('received','responding')) OR
  (previous_status='received' AND NEW.status='responding') OR
  (previous_status='responding' AND NEW.status='review_pending') OR
  (previous_status='review_pending' AND NEW.status IN ('responding','closure_pending')) OR
  (previous_status='closure_pending' AND NEW.status IN ('responding','review_pending','closed'))
 ) THEN RAISE EXCEPTION 'event_invalid_transition' USING ERRCODE='23514'; END IF;
 IF NEW.version=1 AND origin_value='historical_import' AND NEW.status <> 'unknown' THEN
  RAISE EXCEPTION 'historical_initial_status_must_be_unknown' USING ERRCODE='23514'; END IF;
 IF previous_status='closed' AND NEW.status <> 'closed' THEN
  RAISE EXCEPTION 'closed_event_requires_new_related_event' USING ERRCODE='23514'; END IF;
 IF NEW.status='closed' THEN
  SELECT * INTO review FROM brunei.closure_reviews WHERE id=NEW.closure_review_id AND event_id=NEW.event_id;
  IF review.decision IS DISTINCT FROM 'approved' OR review.based_on_event_version <> NEW.version-1 THEN
   RAISE EXCEPTION 'closure_review_stale_or_unapproved' USING ERRCODE='23514'; END IF;
  IF EXISTS (SELECT 1 FROM brunei.current_tasks WHERE event_id=NEW.event_id AND required_for_closure AND (status IS NULL OR status NOT IN ('completed','waived'))) THEN
   RAISE EXCEPTION 'closure_blocked_by_tasks' USING ERRCODE='23514'; END IF;
  IF NOT EXISTS (SELECT 1 FROM brunei.sop_runs WHERE event_id=NEW.event_id) THEN
   RAISE EXCEPTION 'closure_requires_sop_run' USING ERRCODE='23514'; END IF;
  IF EXISTS (SELECT 1 FROM brunei.current_sop_steps WHERE event_id=NEW.event_id AND required_for_closure AND (status IS NULL OR status NOT IN ('completed','waived'))) THEN
   RAISE EXCEPTION 'closure_blocked_by_sop' USING ERRCODE='23514'; END IF;
  IF EXISTS (SELECT 1 FROM brunei.current_reports WHERE event_id=NEW.event_id AND processing_status <> 'completed') AND length(trim(review.remaining_report_disposition))=0 THEN
   RAISE EXCEPTION 'closure_requires_unresolved_report_disposition' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE CONSTRAINT TRIGGER event_version_rules AFTER INSERT ON event_versions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_event_version();

-- A new pending task after closure is also rejected; it cannot race a closure transaction.
CREATE FUNCTION check_closed_work() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM brunei.current_events WHERE id=NEW.event_id AND status='closed') THEN
  RAISE EXCEPTION 'closed_event_work_must_use_related_event' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER c_closed_report BEFORE INSERT ON reports FOR EACH ROW EXECUTE FUNCTION check_closed_work();
CREATE TRIGGER c_closed_task BEFORE INSERT ON tasks FOR EACH ROW EXECUTE FUNCTION check_closed_work();
CREATE TRIGGER c_closed_task_update BEFORE INSERT ON task_updates FOR EACH ROW EXECUTE FUNCTION check_closed_work();
CREATE TRIGGER c_closed_sop BEFORE INSERT ON sop_runs FOR EACH ROW EXECUTE FUNCTION check_closed_work();
CREATE TRIGGER c_closed_sop_update BEFORE INSERT ON sop_step_updates FOR EACH ROW EXECUTE FUNCTION check_closed_work();

-- Prevent late definition insertion from changing an already used workflow.
CREATE FUNCTION freeze_used_sop() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
BEGIN
 PERFORM 1 FROM brunei.sop_versions WHERE id=NEW.sop_version_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM brunei.sop_runs WHERE sop_version_id=NEW.sop_version_id) THEN
  RAISE EXCEPTION 'used_sop_definition_is_frozen' USING ERRCODE='55000'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER freeze_step_definition BEFORE INSERT ON sop_step_definitions FOR EACH ROW EXECUTE FUNCTION freeze_used_sop();
CREATE TRIGGER freeze_dependency BEFORE INSERT ON sop_dependencies FOR EACH ROW EXECUTE FUNCTION freeze_used_sop();


CREATE FUNCTION check_task_update() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE previous brunei.task_updates;
BEGIN
 SELECT * INTO previous FROM brunei.task_updates WHERE task_id=NEW.task_id AND version < NEW.version ORDER BY version DESC LIMIT 1;
 IF NEW.version=1 AND NEW.status <> 'pending' THEN RAISE EXCEPTION 'task_starts_pending' USING ERRCODE='23514'; END IF;
 IF previous.status IN ('completed','waived') THEN RAISE EXCEPTION 'task_terminal' USING ERRCODE='23514'; END IF;
 IF NEW.status='submitted' AND previous.status IS DISTINCT FROM 'in_progress' THEN
  RAISE EXCEPTION 'task_not_in_progress' USING ERRCODE='23514'; END IF;
 IF NEW.status='completed' AND (previous.status IS DISTINCT FROM 'submitted' OR previous.actor_id=NEW.actor_id OR NEW.reviewed_by IS DISTINCT FROM NEW.actor_id) THEN
  RAISE EXCEPTION 'task_completion_requires_independent_review' USING ERRCODE='23514'; END IF;
 IF NEW.status='waived' AND NEW.reviewed_by IS DISTINCT FROM NEW.actor_id THEN
  RAISE EXCEPTION 'task_waiver_requires_reviewer' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER d_task_rules BEFORE INSERT ON task_updates FOR EACH ROW EXECUTE FUNCTION check_task_update();
CREATE FUNCTION check_submission_evidence() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE submission brunei.sop_step_updates;
BEGIN
 SELECT * INTO submission FROM brunei.sop_step_updates WHERE id=NEW.update_id;
 IF NOT EXISTS(SELECT 1 FROM brunei.current_media WHERE id=NEW.media_id AND privacy_review='approved') THEN
  RAISE EXCEPTION 'evidence_media_not_approved' USING ERRCODE='23514'; END IF;
 IF submission.status IS DISTINCT FROM 'submitted' OR EXISTS(
   SELECT 1 FROM brunei.sop_step_updates WHERE step_id=submission.step_id AND version > submission.version
 ) THEN RAISE EXCEPTION 'evidence_requires_current_submission' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER b_submission_evidence BEFORE INSERT ON sop_submission_evidence FOR EACH ROW EXECUTE FUNCTION check_submission_evidence();

CREATE FUNCTION check_action_report_task() RETURNS trigger LANGUAGE plpgsql SET search_path = brunei, pg_catalog, public AS $$
DECLARE task_report uuid;
BEGIN
 IF NEW.task_id IS NOT NULL AND NEW.report_id IS NOT NULL THEN
  SELECT report_id INTO task_report FROM brunei.tasks WHERE id=NEW.task_id;
  IF task_report IS NOT NULL AND task_report <> NEW.report_id THEN
   RAISE EXCEPTION 'action_task_report_mismatch' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER b_action_parent BEFORE INSERT ON event_actions FOR EACH ROW EXECUTE FUNCTION check_action_report_task();

-- The API transaction must append audit_events and outbox_events with its command ID.
-- Database owner/migration credentials must never be used by the application.
REVOKE ALL ON ALL TABLES IN SCHEMA brunei FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA brunei FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA brunei FROM PUBLIC;
COMMIT;
