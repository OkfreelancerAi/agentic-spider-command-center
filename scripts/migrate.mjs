import postgres from "postgres";
import { readdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is required. No migration was run.");
  process.exit(1);
}
const sql = postgres(databaseUrl, { max: 1, connect_timeout: 10, idle_timeout: 5 });

try {
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  const files = (await readdir(resolve(root, "db/migrations")))
    .filter(name => /^\\d+_[a-z0-9_]+\\.sql$/.test(name))
    .sort();

  for (const name of files) {
    const [existing] = await sql`SELECT name FROM schema_migrations WHERE name=${name}`;
    if (existing) {
      console.log(`SKIP ${name} (already applied)`);
      continue;
    }
    console.log(`APPLY ${name}`);
    // Each migration owns its BEGIN/COMMIT boundary. Record it only after it succeeds.
    await sql.file(resolve(root, "db/migrations", name));
    await sql`INSERT INTO schema_migrations(name) VALUES (${name}) ON CONFLICT DO NOTHING`;
    console.log(`OK ${name}`);
  }

  const rows = await sql`SELECT name, applied_at FROM schema_migrations ORDER BY name`;
  console.log(`Verified ${rows.length} recorded migrations.`);
} catch (error) {
  console.error("Migration failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
