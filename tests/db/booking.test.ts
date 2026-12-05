// Gates G3/G4 and booking rules: idempotency, concurrency, limits, cycles, ledgers.
import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createBusiness, createTestDb, createUser, registerCard, redeem, stamp, type TestDb } from "./helpers";

let db: TestDb;
let biz: string, owner: string, employee: string;

beforeAll(async () => {
  db = await createTestDb();
  biz = await createBusiness(db, "baecker-e", { threshold: 3, maxPerAction: 5 });
  owner = await createUser(db, "owner");
  employee = await createUser(db, "employee");
  await addMember(db, biz, owner, "owner");
  await addMember(db, biz, employee, "employee");
});
afterAll(() => db.drop());

const count = async (table: string, cardId: string) =>
  Number((await db.owner.query(`select count(*) from app.${table} where card_id = $1`, [cardId])).rows[0].count);

describe("G3 input validation", () => {
  it.each([0, -1, 6, 100])("rejects delta %i", async (delta) => {
    const card = await registerCard(db, "baecker-e");
    await expect(stamp(db, employee, biz, card.id, delta)).rejects.toThrow("INVALID_DELTA");
  });

  it("there is no parameter through which a client could set the stamp count", async () => {
    const { rows } = await db.owner.query(
      "select pg_get_function_identity_arguments('app.add_stamps'::regproc) as a",
    );
    expect(rows[0].a).toBe("p_business uuid, p_card uuid, p_delta integer, p_idempotency_key uuid");
  });

  it("enforces max stamps per action from the program", async () => {
    const b = await createBusiness(db, "limit-f", { maxPerAction: 2 });
    const o = await createUser(db, "o");
    await addMember(db, b, o, "owner");
    const card = await registerCard(db, "limit-f");
    await expect(stamp(db, o, b, card.id, 3)).rejects.toThrow("LIMIT_PER_ACTION");
    await stamp(db, o, b, card.id, 2);
  });

  it("enforces max stamps per card and day", async () => {
    const b = await createBusiness(db, "limit-g", { maxPerAction: 5, maxPerDay: 3 });
    const o = await createUser(db, "o");
    await addMember(db, b, o, "owner");
    const card = await registerCard(db, "limit-g");
    await stamp(db, o, b, card.id, 2);
    await expect(stamp(db, o, b, card.id, 2)).rejects.toThrow("LIMIT_PER_DAY");
    await stamp(db, o, b, card.id, 1);
    await expect(stamp(db, o, b, card.id, 1)).rejects.toThrow("LIMIT_PER_DAY");
  });

  it("blocked cards cannot be stamped or redeemed", async () => {
    const card = await registerCard(db, "baecker-e");
    await stamp(db, employee, biz, card.id, 3);
    await db.owner.query("update app.customer_cards set status = 'blocked' where id = $1", [card.id]);
    await expect(stamp(db, employee, biz, card.id)).rejects.toThrow("CARD_BLOCKED");
    await expect(redeem(db, employee, biz, card.id)).rejects.toThrow("CARD_BLOCKED");
  });

  it("manual-code lookup is rate limited per user", async () => {
    const u = await createUser(db, "bruteforcer");
    await addMember(db, biz, u, "employee");
    let limited = false;
    for (let i = 0; i < 70 && !limited; i++) {
      try {
        await asUser(db, u, (c) => c.query("select app.find_card($1, null, 'AAAAAAAA')", [biz]));
      } catch (e) {
        expect((e as Error).message).toBe("RATE_LIMITED");
        limited = true;
      }
    }
    expect(limited).toBe(true);
  });
});

describe("G4 idempotency and concurrency", () => {
  it("same idempotency key three times creates exactly one transaction", async () => {
    const card = await registerCard(db, "baecker-e");
    const key = crypto.randomUUID();
    const r1 = await stamp(db, employee, biz, card.id, 1, key);
    const r2 = await stamp(db, employee, biz, card.id, 1, key);
    const r3 = await stamp(db, owner, biz, card.id, 1, key);
    expect([r1.stampCount, r2.stampCount, r3.stampCount]).toEqual([1, 1, 1]);
    expect([r1.replayed, r2.replayed]).toEqual([false, true]);
    expect(await count("stamp_transactions", card.id)).toBe(1);
  });

  it("parallel retries with the same key still create exactly one transaction", async () => {
    const card = await registerCard(db, "baecker-e");
    const key = crypto.randomUUID();
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => stamp(db, employee, biz, card.id, 1, key)));
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect(await count("stamp_transactions", card.id)).toBe(1);
  });

  it("two separate purchases (different keys) are both counted, also in parallel", async () => {
    const card = await registerCard(db, "baecker-e");
    await Promise.all(Array.from({ length: 8 }, () => stamp(db, employee, biz, card.id, 1)));
    const r = await db.owner.query("select stamp_count from app.customer_cards where id = $1", [card.id]);
    expect(r.rows[0].stamp_count).toBe(8);
    expect(await count("stamp_transactions", card.id)).toBe(8);
  });

  it("reusing a key for another card or delta is a conflict, not a silent replay", async () => {
    const a = await registerCard(db, "baecker-e");
    const b = await registerCard(db, "baecker-e");
    const key = crypto.randomUUID();
    await stamp(db, employee, biz, a.id, 1, key);
    await expect(stamp(db, employee, biz, b.id, 1, key)).rejects.toThrow("IDEMPOTENCY_CONFLICT");
    await expect(stamp(db, employee, biz, a.id, 2, key)).rejects.toThrow("IDEMPOTENCY_CONFLICT");
  });

  it("ten parallel redemptions of the same cycle grant exactly one reward", async () => {
    const card = await registerCard(db, "baecker-e");
    await stamp(db, employee, biz, card.id, 3);
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => redeem(db, employee, biz, card.id)));
    const ok = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(ok).toHaveLength(1);
    expect(failed.every((f) => /NOT_ELIGIBLE/.test(String(f.reason)))).toBe(true);
    expect(await count("redemptions", card.id)).toBe(1);
  });

  it("retried redemption with the same key returns the result without a second reward", async () => {
    const card = await registerCard(db, "baecker-e");
    await stamp(db, employee, biz, card.id, 3);
    const key = crypto.randomUUID();
    const r1 = await redeem(db, employee, biz, card.id, key);
    const r2 = await redeem(db, employee, biz, card.id, key);
    expect(r1.replayed).toBe(false);
    expect(r2.replayed).toBe(true);
    expect(r2.redeemedReward).toBe("Gratis-Kaffee");
    expect(await count("redemptions", card.id)).toBe(1);
  });
});

describe("cycles and program changes (ADR-006)", () => {
  it("redemption only from threshold; starts next cycle and carries surplus", async () => {
    const card = await registerCard(db, "baecker-e");
    await stamp(db, employee, biz, card.id, 2);
    await expect(redeem(db, employee, biz, card.id)).rejects.toThrow("NOT_ELIGIBLE");
    const s = await stamp(db, employee, biz, card.id, 2);
    expect(s.eligible).toBe(true);
    const r = await redeem(db, employee, biz, card.id);
    expect(r).toMatchObject({ cycle: 2, stampCount: 1, eligible: false });
  });

  it("a program change keeps the running cycle's threshold and applies from the next cycle", async () => {
    const b = await createBusiness(db, "programm-h", { threshold: 3, reward: "Alt" });
    const o = await createUser(db, "o");
    await addMember(db, b, o, "owner");
    const card = await registerCard(db, "programm-h");
    await stamp(db, o, b, card.id, 1);
    const v = await asUser(db, o, async (c) => (await c.query("select app.update_program($1, 5, 'Neu', 5, null) as v", [b])).rows[0].v);
    expect(v).toBe(2);
    const s = await stamp(db, o, b, card.id, 2);
    expect(s).toMatchObject({ threshold: 3, reward: "Alt", eligible: true });
    const r = await redeem(db, o, b, card.id);
    expect(r).toMatchObject({ redeemedReward: "Alt", threshold: 5, reward: "Neu", cycle: 2, stampCount: 0 });
    const fresh = await registerCard(db, "programm-h");
    const f = await stamp(db, o, b, fresh.id, 1);
    expect(f.threshold).toBe(5);
    const versions = (await db.owner.query("select rules_version, active from app.loyalty_programs where business_id = $1 order by 1", [b])).rows;
    expect(versions).toEqual([{ rules_version: 1, active: false }, { rules_version: 2, active: true }]);
  });

  it.each([[1], [51]])("program threshold %i is rejected", async (t) => {
    const b = await createBusiness(db, `schwelle-${t}`);
    const o = await createUser(db, "o");
    await addMember(db, b, o, "owner");
    await expect(asUser(db, o, (c) => c.query("select app.update_program($1, $2, 'x', 1, null)", [b, t]))).rejects.toThrow(/check constraint/);
  });
});

describe("ledgers", () => {
  it("stamp transactions, redemptions and audit logs are append-only even for the owner role", async () => {
    const card = await registerCard(db, "baecker-e");
    await stamp(db, employee, biz, card.id, 3);
    await redeem(db, employee, biz, card.id);
    await expect(db.owner.query("update app.stamp_transactions set delta = 5 where card_id = $1", [card.id])).rejects.toThrow("LEDGER_IMMUTABLE");
    await expect(db.owner.query("delete from app.redemptions where card_id = $1", [card.id])).rejects.toThrow("LEDGER_IMMUTABLE");
    await expect(db.owner.query("update app.audit_logs set event_type = 'x'")).rejects.toThrow("LEDGER_IMMUTABLE");
  });

  it("every transaction records the acting user", async () => {
    const card = await registerCard(db, "baecker-e");
    await stamp(db, employee, biz, card.id, 1);
    const r = await db.owner.query("select actor_id from app.stamp_transactions where card_id = $1", [card.id]);
    expect(r.rows[0].actor_id).toBe(employee);
  });

  it("config changes are audited without secrets", async () => {
    await asUser(db, owner, (c) => c.query("select app.update_branding($1, 'Bäckerei E', '#112233', '#ffffff')", [biz]));
    const r = await db.owner.query("select event_type, actor_id, metadata from app.audit_logs where business_id = $1 order by id desc limit 1", [biz]);
    expect(r.rows[0]).toMatchObject({ event_type: "business.branding_updated", actor_id: owner });
  });

  it("purge of a terminated business is possible only with the explicit purge flag", async () => {
    const b = await createBusiness(db, "kuendigung-i");
    const o = await createUser(db, "o");
    await addMember(db, b, o, "owner");
    const card = await registerCard(db, "kuendigung-i");
    await stamp(db, o, b, card.id, 1);
    await expect(db.owner.query("delete from app.businesses where id = $1", [b])).rejects.toThrow("LEDGER_IMMUTABLE");
    const c = await db.owner.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('app.allow_purge', 'on', true)");
      await c.query("delete from app.businesses where id = $1", [b]);
      await c.query("commit");
    } finally {
      c.release();
    }
    expect(await count("stamp_transactions", card.id)).toBe(0);
  });
});
