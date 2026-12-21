/**
 * One-off import of a legacy SQLite database (app.db) into PostgreSQL.
 * The target must be empty with migrations applied (`prisma migrate deploy`).
 *
 * Run with: DATABASE_URL=postgresql://… npx tsx scripts/import-sqlite.ts path/to/app.db
 */
import Database from "better-sqlite3";
import "dotenv/config";
import { Client } from "pg";

type Column = { table_name: string; column_name: string; data_type: string };

function convert(value: unknown, type: string) {
  if (value === null || value === undefined) return null;
  if (type === "boolean") return value === 1 || value === "1" || value === true || value === "true";
  if (type.startsWith("timestamp")) return new Date(typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value as string | number);
  return value;
}

async function main() {
  const source = process.argv[2];
  if (!source || !process.env.DATABASE_URL) throw new Error("Usage: DATABASE_URL=postgresql://… tsx scripts/import-sqlite.ts app.db");
  const sqlite = new Database(source, { readonly: true });
  const pg = new Client({ connectionString: process.env.DATABASE_URL });
  await pg.connect();

  const { rows: columns } = await pg.query<Column>(
    `SELECT table_name, column_name, data_type FROM information_schema.columns
     WHERE table_schema = current_schema() AND table_name <> '_prisma_migrations' ORDER BY table_name, ordinal_position`,
  );
  const tables = new Map<string, Column[]>();
  for (const column of columns) tables.set(column.table_name, [...tables.get(column.table_name) ?? [], column]);

  const existing = new Set((sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(t => t.name));
  await pg.query("BEGIN");
  // Rows are copied table by table, so foreign keys are checked only once everything is in place.
  await pg.query("SET CONSTRAINTS ALL DEFERRED");
  await pg.query("SET session_replication_role = replica");
  const report: Record<string, number> = {};
  for (const [table, cols] of tables) {
    if (!existing.has(table)) { report[table] = 0; continue; }
    const sourceColumns = new Set((sqlite.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map(c => c.name));
    const shared = cols.filter(c => sourceColumns.has(c.column_name));
    const rows = sqlite.prepare(`SELECT ${shared.map(c => `"${c.column_name}"`).join(", ")} FROM "${table}"`).all() as Record<string, unknown>[];
    const sql = `INSERT INTO "${table}" (${shared.map(c => `"${c.column_name}"`).join(", ")}) VALUES (${shared.map((_, i) => `$${i + 1}`).join(", ")})`;
    for (const row of rows) await pg.query(sql, shared.map(c => convert(row[c.column_name], c.data_type)));
    report[table] = rows.length;
  }
  await pg.query("SET session_replication_role = origin");
  await pg.query("COMMIT");

  for (const table of tables.keys()) {
    const { rows } = await pg.query<{ count: string }>(`SELECT count(*) FROM "${table}"`);
    if (Number(rows[0].count) !== report[table]) throw new Error(`Row count mismatch for ${table}`);
  }
  console.table(report);
  await pg.end();
  sqlite.close();
}

main().catch(error => { console.error(error); process.exit(1); });
