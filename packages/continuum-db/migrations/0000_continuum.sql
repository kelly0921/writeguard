CREATE TABLE IF NOT EXISTS continuum_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name STRING NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_providers_name_uq UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS continuum_api_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES continuum_providers(id),
  name STRING NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_api_products_provider_name_uq UNIQUE (provider_id, name)
);

CREATE TABLE IF NOT EXISTS continuum_api_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_product_id UUID NOT NULL REFERENCES continuum_api_products(id),
  version STRING NOT NULL,
  specification JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_api_versions_product_version_uq
    UNIQUE (api_product_id, version)
);

CREATE TABLE IF NOT EXISTS continuum_migration_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES continuum_providers(id),
  api_product_id UUID NOT NULL REFERENCES continuum_api_products(id),
  current_version_id UUID NOT NULL REFERENCES continuum_api_versions(id),
  target_version_id UUID NOT NULL REFERENCES continuum_api_versions(id),
  name STRING NOT NULL,
  planned_release_date DATE NOT NULL,
  migration_guide STRING NOT NULL,
  verification_instructions JSONB NOT NULL,
  status STRING NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS continuum_repository_installations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES continuum_providers(id),
  installation_kind STRING NOT NULL,
  external_installation_id STRING,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_repository_installations_external_uq
    UNIQUE (provider_id, installation_kind, external_installation_id)
);

CREATE TABLE IF NOT EXISTS continuum_repositories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES continuum_providers(id),
  installation_id UUID REFERENCES continuum_repository_installations(id),
  external_repository_id STRING,
  owner_name STRING NOT NULL,
  repository_name STRING NOT NULL,
  default_branch STRING NOT NULL DEFAULT 'main',
  authorized BOOL NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_repositories_provider_name_uq
    UNIQUE (provider_id, owner_name, repository_name)
);

CREATE TABLE IF NOT EXISTS continuum_migration_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES continuum_migration_campaigns(id),
  repository_id UUID NOT NULL REFERENCES continuum_repositories(id),
  state STRING NOT NULL,
  current_checkpoint STRING NOT NULL,
  attempt_number INT4 NOT NULL DEFAULT 1,
  idempotency_key STRING NOT NULL,
  branch_key STRING NOT NULL,
  lease_owner STRING,
  lease_expires_at TIMESTAMPTZ,
  pr_publication_status STRING NOT NULL DEFAULT 'NOT_REQUESTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_migration_runs_campaign_repository_uq
    UNIQUE (campaign_id, repository_id),
  CONSTRAINT continuum_migration_runs_idempotency_uq UNIQUE (idempotency_key),
  CONSTRAINT continuum_migration_runs_branch_uq UNIQUE (branch_key)
);

CREATE INDEX IF NOT EXISTS continuum_migration_runs_lease_idx
  ON continuum_migration_runs (state, lease_expires_at);

CREATE TABLE IF NOT EXISTS continuum_run_checkpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES continuum_migration_runs(id) ON DELETE CASCADE,
  checkpoint STRING NOT NULL,
  attempt_number INT4 NOT NULL,
  payload JSONB NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_run_checkpoints_run_checkpoint_attempt_uq
    UNIQUE (run_id, checkpoint, attempt_number)
);

CREATE TABLE IF NOT EXISTS continuum_run_events (
  event_sequence INT8 PRIMARY KEY DEFAULT unique_rowid(),
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES continuum_providers(id),
  run_id UUID NOT NULL REFERENCES continuum_migration_runs(id) ON DELETE CASCADE,
  event_type STRING NOT NULL,
  previous_state STRING,
  new_state STRING NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_run_events_id_uq UNIQUE (id)
);

CREATE INDEX IF NOT EXISTS continuum_run_events_run_sequence_idx
  ON continuum_run_events (run_id, event_sequence);

CREATE TABLE IF NOT EXISTS continuum_analysis_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES continuum_migration_runs(id) ON DELETE CASCADE,
  classification STRING NOT NULL,
  summary STRING NOT NULL,
  evidence JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS continuum_test_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES continuum_migration_runs(id) ON DELETE CASCADE,
  attempt_number INT4 NOT NULL,
  command_name STRING NOT NULL,
  exit_code INT4,
  duration_ms INT8 NOT NULL,
  timed_out BOOL NOT NULL DEFAULT false,
  redacted_output STRING NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS continuum_pull_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES continuum_migration_runs(id) ON DELETE CASCADE,
  branch_key STRING NOT NULL,
  external_pull_request_id STRING,
  url STRING,
  status STRING NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_pull_requests_run_uq UNIQUE (run_id),
  CONSTRAINT continuum_pull_requests_branch_uq UNIQUE (branch_key)
);

CREATE TABLE IF NOT EXISTS continuum_migration_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES continuum_providers(id),
  api_product_id UUID NOT NULL REFERENCES continuum_api_products(id),
  source_version STRING NOT NULL,
  target_version STRING NOT NULL,
  language STRING NOT NULL,
  memory_kind STRING NOT NULL,
  summary STRING NOT NULL,
  code_shape STRING NOT NULL,
  accepted_by_human BOOL NOT NULL DEFAULT false,
  embedding_model_id STRING NOT NULL,
  embedding_dimension INT4 NOT NULL,
  embedding VECTOR(1024) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT continuum_migration_memories_dimension_ck
    CHECK (embedding_dimension = 1024),
  VECTOR INDEX continuum_migration_memories_embedding_idx
    (provider_id, language, embedding vector_cosine_ops)
);
