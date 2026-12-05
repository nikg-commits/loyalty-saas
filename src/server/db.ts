import "server-only";
import pg from "pg";
import { serverEnv } from "./env";

const g = globalThis as unknown as { __runtimePool?: pg.Pool };

function pool(): pg.Pool {
  g.__runtimePool ??= new pg.Pool({ connectionString: serverEnv().DATABASE_URL_RUNTIME, max: 10 });
  return g.__runtimePool;
}

/**
 * Runs fn in one transaction as role app_runtime, acting for userId.
 * userId must come from a validated session (or be null for anonymous public calls).
 */
export async function withActor<T>(userId: string | null, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.user_id', $1, true)", [userId ?? ""]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Convenience for functions returning a single JSON value. */
export async function callJson<T>(userId: string | null, sql: string, params: unknown[]): Promise<T> {
  return withActor(userId, async (c) => (await c.query<{ r: T }>(sql, params)).rows[0]?.r as T);
}
