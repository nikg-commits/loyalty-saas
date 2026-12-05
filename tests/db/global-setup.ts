// Starts one throwaway PostgreSQL 17 cluster for the whole test run and prepares a
// migrated template database. Each test file clones it (see helpers.ts).
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import type { TestProject } from "vitest/node";
import { startLocalCluster } from "../../db/embedded";
import { enableLocalRoleLogins, migrate } from "../../db/migrate";

export interface TestPgInfo {
  port: number;
  superPassword: string;
  runtimePassword: string;
  authPassword: string;
}

declare module "vitest" {
  export interface ProvidedContext {
    pg: TestPgInfo;
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

export default async function setup(project: TestProject) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pg-test-"));
  const info: TestPgInfo = {
    port: await freePort(),
    superPassword: "test-super",
    runtimePassword: "test-runtime",
    authPassword: "test-auth",
  };
  const cluster = await startLocalCluster({
    dataDir: dir,
    port: info.port,
    password: info.superPassword,
    persistent: false,
    quiet: true,
  });
  const admin = new pg.Client({ connectionString: cluster.superuserUrl("postgres") });
  await admin.connect();
  await admin.query("create database tmpl");
  await admin.end();
  await migrate(cluster.superuserUrl("tmpl"));
  await enableLocalRoleLogins(cluster.superuserUrl("tmpl"), { runtime: info.runtimePassword, auth: info.authPassword });
  project.provide("pg", info);

  return async () => {
    await cluster.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  };
}
