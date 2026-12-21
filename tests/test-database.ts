import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

const DEFAULT_URL = "postgresql://vekt:vekt@localhost:5432/vekt";

/**
 * Creates an isolated PostgreSQL schema with every migration applied.
 * Returns null when TEST_DATABASE_URL (or the local default) is unreachable.
 */
export async function createTestDatabase() {
  const base = process.env.TEST_DATABASE_URL ?? DEFAULT_URL;
  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const client = new Client({ connectionString: base });
  try {
    await client.connect();
  } catch {
    return null;
  }
  const migrations = path.join(process.cwd(), "schema", "migrations");
  await client.query(`CREATE SCHEMA "${schema}"`);
  await client.query(`SET search_path TO "${schema}"`);
  for (const migration of readdirSync(migrations).sort()) {
    if (migration === "migration_lock.toml") continue;
    await client.query(readFileSync(path.join(migrations, migration, "migration.sql"), "utf8"));
  }
  await client.end();
  const url = new URL(base);
  url.searchParams.set("schema", schema);
  return {
    url: url.toString(),
    async drop() {
      const admin = new Client({ connectionString: base });
      await admin.connect();
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      await admin.end();
    },
  };
}
