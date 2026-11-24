ALTER TABLE continuum_run_events
  ADD COLUMN IF NOT EXISTS run_sequence INT4;

CREATE UNIQUE INDEX IF NOT EXISTS continuum_run_events_run_sequence_uq
  ON continuum_run_events (run_id, run_sequence)
  WHERE run_sequence IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS continuum_analysis_findings_run_uq
  ON continuum_analysis_findings (run_id);

CREATE UNIQUE INDEX IF NOT EXISTS continuum_test_results_run_attempt_command_uq
  ON continuum_test_results (run_id, attempt_number, command_name);

CREATE INDEX IF NOT EXISTS continuum_run_checkpoints_latest_idx
  ON continuum_run_checkpoints (run_id, checkpoint, attempt_number DESC);
