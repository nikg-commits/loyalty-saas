// Local-only PostgreSQL cluster for development and tests (ADR-010).
// Runs real PostgreSQL 17 binaries from node_modules; nothing is installed system-wide.
// Never used in production.
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";

export interface LocalCluster {
  pg: EmbeddedPostgres;
  port: number;
  superuserUrl: (database: string) => string;
  stop: () => Promise<void>;
}

const SUPERUSER = "postgres";

export async function startLocalCluster(opts: {
  dataDir: string;
  port: number;
  password: string;
  persistent: boolean;
  quiet?: boolean;
}): Promise<LocalCluster> {
  const pg = new EmbeddedPostgres({
    databaseDir: opts.dataDir,
    port: opts.port,
    user: SUPERUSER,
    password: opts.password,
    persistent: opts.persistent,
    authMethod: "scram-sha-256",
    // Listen on loopback only; the local cluster must never be reachable from the network.
    postgresFlags: ["-c", "listen_addresses=127.0.0.1", "-c", "max_connections=60"],
    onLog: opts.quiet ? () => {} : (m) => process.stdout.write(`[pg] ${m}`),
    onError: (e) => console.error("[pg]", e),
  });

  const initialised = fs.existsSync(`${opts.dataDir}/PG_VERSION`);
  if (!initialised) await pg.initialise();
  await pg.start();

  const pw = encodeURIComponent(opts.password);
  return {
    pg,
    port: opts.port,
    superuserUrl: (database) => `postgres://${SUPERUSER}:${pw}@127.0.0.1:${opts.port}/${database}`,
    stop: () => pg.stop(),
  };
}
