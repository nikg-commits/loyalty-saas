// Prints the SQL that Better Auth needs for the current authBaseOptions.
// Use it when upgrading Better Auth and copy changes into a new migration.
// Usage: npx tsx scripts/gen-auth-schema.ts
import { getMigrations } from "better-auth/db/migration";
import { Pool } from "pg";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startLocalCluster } from "../db/embedded";
import { authBaseOptions } from "../src/server/auth-options";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "auth-schema-"));
const cluster = await startLocalCluster({ dataDir: dir, port: 54390, password: "gen", persistent: false, quiet: true });
try {
  const pool = new Pool({ connectionString: cluster.superuserUrl("postgres") });
  const { compileMigrations } = await getMigrations({ ...authBaseOptions, database: pool });
  console.log(await compileMigrations());
  await pool.end();
} finally {
  await cluster.stop();
}
