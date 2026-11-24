import pg from "pg";
import { continuumDatabaseUrl } from "./config.js";

const { Pool } = pg;
const pool = new Pool({ connectionString: continuumDatabaseUrl(), max: 1 });

try {
  const versionResult = await pool.query<{ version: string }>("SELECT version()");
  const version = versionResult.rows[0]?.version ?? "";
  if (!version.includes("CockroachDB")) {
    throw new Error("Continuum requires CockroachDB; the configured server reported another database");
  }
  const settingResult = await pool.query<Record<string, unknown>>(
    "SHOW CLUSTER SETTING feature.vector_index.enabled"
  );
  const settingValue = Object.values(settingResult.rows[0] ?? {})[0];
  if (settingValue !== true && settingValue !== "true" && settingValue !== "on") {
    throw new Error(
      "CockroachDB vector indexes are disabled. Enable feature.vector_index.enabled before migration."
    );
  }
  console.log("Continuum database doctor passed: CockroachDB and vector indexes are available.");
} catch (error) {
  const connectionRefused =
    (error as NodeJS.ErrnoException).code === "ECONNREFUSED" ||
    (error instanceof AggregateError &&
      error.errors.some(
        (cause) => (cause as NodeJS.ErrnoException).code === "ECONNREFUSED"
      ));
  console.error(
    connectionRefused
      ? "Continuum database doctor failed: no database accepted the connection. Start the local CockroachDB service or configure the Cloud URL."
      : `Continuum database doctor failed: ${
          error instanceof Error ? error.message : "unknown error"
        }`
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
