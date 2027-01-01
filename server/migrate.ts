import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { ENV } from "./_core/env";

function needsSsl(connectionString: string) {
  return /supabase\.co|pooler\.supabase\.com|sslmode=require/i.test(connectionString);
}

async function migrate() {
  if (!ENV.databaseUrl) throw new Error("DATABASE_URL is required");
  const pool = new Pool({
    connectionString: ENV.databaseUrl,
    ...(needsSsl(ENV.databaseUrl) ? { ssl: { rejectUnauthorized: false } } : {}),
  });
  const client = await pool.connect();
  try {
    await client.query("CREATE TABLE IF NOT EXISTS skillhub_schema_migrations (name varchar(120) PRIMARY KEY, applied_at timestamp NOT NULL DEFAULT now())");
    const dir = path.resolve("supabase/migrations");
    const files = (await fs.readdir(dir)).filter(file => file.endsWith(".sql")).sort();
    for (const file of files) {
      const name = file.replace(/\.sql$/, "");
      const applied = await client.query("SELECT name FROM skillhub_schema_migrations WHERE name = $1", [name]);
      if (applied.rows.length) {
        console.log(`Skipping already applied migration: ${name}`);
        continue;
      }
      const sql = await fs.readFile(path.join(dir, file), "utf8");
      await client.query(sql);
      await client.query("INSERT INTO skillhub_schema_migrations (name) VALUES ($1)", [name]);
      console.log(`Applied migration: ${name}`);
    }
    console.log("PostgreSQL migration complete: SkillHub tables are ready.");
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch(error => { console.error(error); process.exitCode = 1; });
