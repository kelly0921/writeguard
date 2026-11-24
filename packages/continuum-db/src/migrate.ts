import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { continuumDatabaseUrl } from "./config.js";

const { Pool } = pg;
const migrationNames = ["0000_continuum", "0001_operational_store"] as const;
const pool = new Pool({ connectionString: continuumDatabaseUrl(), max: 1 });
const client = await pool.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS continuum_schema_migrations (
      name STRING PRIMARY KEY,
      checksum STRING NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  for (const migrationName of migrationNames) {
    const migrationUrl = new URL(`../migrations/${migrationName}.sql`, import.meta.url);
    const migrationSql = await readFile(migrationUrl, "utf8");
    const checksum = createHash("sha256").update(migrationSql).digest("hex");
    await client.query("BEGIN");
    try {
      const existing = await client.query<{ checksum: string }>(
        "SELECT checksum FROM continuum_schema_migrations WHERE name = $1",
        [migrationName]
      );
      if (existing.rowCount === 1) {
        if (existing.rows[0]?.checksum !== checksum) {
          throw new Error(`Applied migration ${migrationName} has a checksum mismatch`);
        }
        console.log(`Continuum migration ${migrationName} already applied.`);
      } else {
        await client.query(migrationSql);
        await client.query(
          "INSERT INTO continuum_schema_migrations (name, checksum) VALUES ($1, $2)",
          [migrationName, checksum]
        );
        console.log(`Applied Continuum migration ${migrationName}.`);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
} finally {
  client.release();
  await pool.end();
}
