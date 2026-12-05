import crypto from "node:crypto";
import pg from "pg";
import { inject } from "vitest";

export interface TestDb {
  owner: pg.Pool; // migration owner (superuser locally): fixtures only
  runtime: pg.Pool; // app_runtime: what the Next.js server uses
  drop: () => Promise<void>;
}

export async function createTestDb(): Promise<TestDb> {
  const info = inject("pg");
  const name = `t_${crypto.randomBytes(6).toString("hex")}`;
  const url = (user: string, pw: string, db: string) => `postgres://${user}:${pw}@127.0.0.1:${info.port}/${db}`;
  const admin = new pg.Client({ connectionString: url("postgres", info.superPassword, "postgres") });
  await admin.connect();
  await admin.query(`create database ${name} template tmpl`);
  await admin.end();
  const owner = new pg.Pool({ connectionString: url("postgres", info.superPassword, name), max: 4 });
  const runtime = new pg.Pool({ connectionString: url("app_runtime", info.runtimePassword, name), max: 20 });
  return {
    owner,
    runtime,
    drop: async () => {
      await owner.end();
      await runtime.end();
      const a = new pg.Client({ connectionString: url("postgres", info.superPassword, "postgres") });
      await a.connect();
      await a.query(`drop database if exists ${name} with (force)`);
      await a.end();
    },
  };
}

export function tokenPair() {
  const token = crypto.randomBytes(32).toString("base64url");
  const hash = crypto.createHash("sha256").update(token).digest();
  return { token, hash };
}

let seq = 0;
export async function createUser(db: TestDb, label: string): Promise<string> {
  const id = `user_${label}_${++seq}_${crypto.randomBytes(4).toString("hex")}`;
  await db.owner.query(
    `insert into auth."user" (id, name, email, "emailVerified") values ($1, $2, $3, false)`,
    [id, label, `${id}@example.test`],
  );
  return id;
}

export async function createBusiness(
  db: TestDb,
  slug: string,
  program: { threshold?: number; reward?: string; maxPerAction?: number; maxPerDay?: number | null } = {},
): Promise<string> {
  const { rows } = await db.owner.query<{ id: string }>(
    "insert into app.businesses (name, slug) values ($1, $2) returning id",
    [`Test ${slug}`, slug],
  );
  const id = rows[0].id;
  await db.owner.query(
    `insert into app.loyalty_programs (business_id, rules_version, threshold, reward_description, max_stamps_per_action, max_stamps_per_day)
     values ($1, 1, $2, $3, $4, $5)`,
    [id, program.threshold ?? 3, program.reward ?? "Gratis-Kaffee", program.maxPerAction ?? 5, program.maxPerDay ?? null],
  );
  return id;
}

export async function addMember(db: TestDb, businessId: string, userId: string, role: "owner" | "employee", status = "active") {
  await db.owner.query(
    "insert into app.memberships (business_id, user_id, role, status) values ($1, $2, $3, $4)",
    [businessId, userId, role, status],
  );
}

/** Runs fn in one transaction as app_runtime acting for userId (null = anonymous). */
export async function asUser<T>(db: TestDb, userId: string | null, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db.runtime.connect();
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

export async function registerCard(db: TestDb, slug: string, ipKey: string | null = null) {
  const { token, hash } = tokenPair();
  await asUser(db, null, (c) => c.query("select app.register_card($1, $2, $3)", [slug, hash, ipKey]));
  const card = await db.owner.query<{ id: string; manual_code: string }>(
    "select id, manual_code from app.customer_cards where token_hash = $1",
    [hash],
  );
  return { token, hash, id: card.rows[0].id, manualCode: card.rows[0].manual_code };
}

export interface CardState {
  cardId: string;
  stampCount: number;
  threshold: number;
  cycle: number;
  eligible: boolean;
  replayed?: boolean;
  redeemedReward?: string;
  reward: string;
  status: string;
}

export function stamp(db: TestDb, userId: string | null, businessId: string, cardId: string, delta = 1, key: string = crypto.randomUUID()) {
  return asUser(db, userId, async (c) =>
    (await c.query<{ r: CardState }>("select app.add_stamps($1, $2, $3, $4) as r", [businessId, cardId, delta, key])).rows[0].r,
  );
}

export function redeem(db: TestDb, userId: string | null, businessId: string, cardId: string, key: string = crypto.randomUUID()) {
  return asUser(db, userId, async (c) =>
    (await c.query<{ r: CardState }>("select app.redeem_reward($1, $2, $3) as r", [businessId, cardId, key])).rows[0].r,
  );
}
