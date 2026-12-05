// Starts the local embedded PostgreSQL (data in .data/pg), applies migrations and keeps running.
//   npm run db:start            start and keep running
//   npm run db:reset            delete local data, recreate, seed demo data, exit
import fs from "node:fs";
import pg from "pg";
import { startLocalCluster, type LocalCluster } from "../db/embedded";
import { enableLocalRoleLogins, migrate } from "../db/migrate";
import { ensureLocalEnv } from "./local-env";
import { seedDemo } from "./seed";

const DATA_DIR = ".data/pg";

export async function startDevDatabase(opts: { reset?: boolean; seed?: boolean } = {}): Promise<LocalCluster> {
  const env = ensureLocalEnv();
  if (opts.reset) fs.rmSync(DATA_DIR, { recursive: true, force: true });
  fs.mkdirSync(".data", { recursive: true });
  const fresh = !fs.existsSync(`${DATA_DIR}/PG_VERSION`);
  const cluster = await startLocalCluster({
    dataDir: DATA_DIR,
    port: Number(env.LOCAL_PG_PORT),
    password: env.LOCAL_PG_SUPERUSER_PASSWORD,
    persistent: true,
    quiet: true,
  });
  if (fresh) {
    const c = new pg.Client({ connectionString: cluster.superuserUrl("postgres") });
    await c.connect();
    await c.query("create database loyalty");
    await c.end();
  }
  const ownerUrl = cluster.superuserUrl("loyalty");
  await migrate(ownerUrl, (m) => console.log(`[db] ${m}`));
  await enableLocalRoleLogins(ownerUrl, { runtime: env.LOCAL_PG_RUNTIME_PASSWORD, auth: env.LOCAL_PG_AUTH_PASSWORD });
  if (fresh || opts.seed) await seedDemo();
  console.log(`[db] PostgreSQL läuft auf 127.0.0.1:${env.LOCAL_PG_PORT} (Datenbank "loyalty")`);
  return cluster;
}

const isMain = process.argv[1]?.endsWith("db.ts");
if (isMain) {
  const reset = process.argv.includes("--reset");
  const exit = process.argv.includes("--exit");
  const cluster = await startDevDatabase({ reset, seed: reset });
  const stop = async () => {
    await cluster.stop();
    process.exit(0);
  };
  if (exit) await stop();
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
