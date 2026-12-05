// Schema-wide security invariants plus the throttling functions of migration 0003.
// The invariant tests protect against mistakes in future migrations (e.g. a forgotten REVOKE).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createTestDb, type TestDb } from "./helpers";

let db: TestDb;
beforeAll(async () => {
  db = await createTestDb();
});
afterAll(() => db.drop());

const KEY = "acct_key_0123456789abcdefABCDEF";

describe("schema invariants", () => {
  it("no function in schema app is executable by PUBLIC", async () => {
    const { rows } = await db.owner.query(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'app' and exists (
        select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where a.grantee = 0 and a.privilege_type = 'EXECUTE')`);
    expect(rows.map((r) => r.proname)).toEqual([]);
  });

  it("every SECURITY DEFINER function pins its search_path", async () => {
    const { rows } = await db.owner.query(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'app' and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
    expect(rows.map((r) => r.proname)).toEqual([]);
  });

  it("row level security is enabled on every table in schema app", async () => {
    const { rows } = await db.owner.query(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it("app_runtime has no write privilege on any table", async () => {
    const { rows } = await db.owner.query(`
      select c.relname, p.priv from pg_class c join pg_namespace n on n.oid = c.relnamespace
      cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) p(priv)
      where n.nspname in ('app', 'auth') and c.relkind = 'r' and has_table_privilege('app_runtime', c.oid, p.priv)`);
    expect(rows).toEqual([]);
  });

  it("app_auth cannot reach the business schema", async () => {
    const { rows } = await db.owner.query("select has_schema_privilege('app_auth', 'app', 'usage') as u");
    expect(rows[0].u).toBe(false);
  });

  it("app_runtime cannot call the raw rate-limit primitive or read rate-limit buckets", async () => {
    await expect(asUser(db, null, (c) => c.query("select app.rate_limit_hit('x', 1000000, 60)"))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, null, (c) => c.query("select * from app.rate_limits"))).rejects.toThrow(/permission denied/);
  });
});

describe("per-account login throttle", () => {
  const blocked = (key: string) =>
    asUser(db, null, async (c) => (await c.query<{ r: boolean }>("select app.login_throttle_blocked($1) as r", [key])).rows[0].r);
  const fail = (key: string) => asUser(db, null, (c) => c.query("select app.login_throttle_fail($1)", [key]));

  it("blocks after 10 failures within the window, per account", async () => {
    for (let i = 0; i < 9; i++) await fail(KEY);
    expect(await blocked(KEY)).toBe(false);
    await fail(KEY);
    expect(await blocked(KEY)).toBe(true);
    expect(await blocked(`${KEY}other`)).toBe(false);
  });

  it("an old window no longer blocks", async () => {
    const key = `${KEY}old`;
    await db.owner.query("insert into app.rate_limits values ($1, now() - interval '1 hour', 50)", [`login-fail:${key}`]);
    expect(await blocked(key)).toBe(false);
  });

  it("rejects keys that are not server-generated HMACs", async () => {
    for (const bad of ["", "short", "x".repeat(65), "a:b:c:d:e:f:g:h:i:j:k:l:m", "'; drop table app.rate_limits; --"]) {
      await expect(fail(bad)).rejects.toThrow("INVALID_INPUT");
      await expect(blocked(bad)).rejects.toThrow("INVALID_INPUT");
    }
    await expect(asUser(db, null, (c) => c.query("select app.login_throttle_fail(null)"))).rejects.toThrow("INVALID_INPUT");
  });
});

describe("public card rate limit", () => {
  const hit = (key: string) =>
    asUser(db, null, async (c) => (await c.query<{ r: boolean }>("select app.public_card_rate_ok($1) as r", [key])).rows[0].r);

  it("allows requests below the limit", async () => {
    expect(await hit("ipkey_fresh_0123456789ab")).toBe(true);
  });

  it("refuses the 301st request of a minute", async () => {
    const key = "ipkey_full_0123456789abc";
    // Pre-fill the current and the next one-minute window, so the test cannot race a minute boundary.
    await db.owner.query(
      `insert into app.rate_limits (bucket, window_start, hits)
       select $1, to_timestamp(floor(extract(epoch from now()) / 60) * 60) + w * interval '1 minute', 300
       from generate_series(0, 1) w`,
      [`card:${key}`],
    );
    expect(await hit(key)).toBe(false);
  });

  it("rejects malformed keys", async () => {
    await expect(hit("bad key")).rejects.toThrow("INVALID_INPUT");
  });
});
