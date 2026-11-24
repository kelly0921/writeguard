import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";

const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));

describe("Continuum CockroachDB migration contract", () => {
  it("contains operational, episodic, publication, and semantic memory tables", async () => {
    const sql = await readFile(
      path.join(
        workspaceRoot,
        "packages",
        "continuum-db",
        "migrations",
        "0000_continuum.sql"
      ),
      "utf8"
    );
    for (const table of [
      "continuum_migration_campaigns",
      "continuum_migration_runs",
      "continuum_run_checkpoints",
      "continuum_run_events",
      "continuum_analysis_findings",
      "continuum_test_results",
      "continuum_pull_requests",
      "continuum_migration_memories"
    ]) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(sql).toContain("UNIQUE (campaign_id, repository_id)");
    expect(sql).toContain("lease_expires_at TIMESTAMPTZ");
  });

  it("fixes the embedding dimension and prefixes cosine search by provider and language", async () => {
    const sql = await readFile(
      path.join(
        workspaceRoot,
        "packages",
        "continuum-db",
        "migrations",
        "0000_continuum.sql"
      ),
      "utf8"
    );
    expect(sql).toContain("embedding VECTOR(1024) NOT NULL");
    expect(sql).toContain("CHECK (embedding_dimension = 1024)");
    expect(sql).toMatch(
      /\(provider_id,\s*language,\s*embedding vector_cosine_ops\)/u
    );
  });

  it("adds per-run ordering and idempotency indexes in a follow-up migration", async () => {
    const sql = await readFile(
      path.join(
        workspaceRoot,
        "packages",
        "continuum-db",
        "migrations",
        "0001_operational_store.sql"
      ),
      "utf8"
    );
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS run_sequence INT4");
    expect(sql).toContain("continuum_run_events_run_sequence_uq");
    expect(sql).toContain("continuum_analysis_findings_run_uq");
    expect(sql).toContain("continuum_test_results_run_attempt_command_uq");
  });
});
