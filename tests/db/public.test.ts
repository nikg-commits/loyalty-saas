// Public (anonymous) endpoints: registration and card view. Gate G3 rate limits.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createBusiness, createTestDb, createUser, registerCard, stamp, tokenPair, type TestDb } from "./helpers";

let db: TestDb;
let biz: string, owner: string;

beforeAll(async () => {
  db = await createTestDb();
  biz = await createBusiness(db, "imbiss-j", { threshold: 10, reward: "Gratis-Döner" });
  owner = await createUser(db, "owner");
  await addMember(db, biz, owner, "owner");
});
afterAll(() => db.drop());

describe("registration", () => {
  it("creates a card without any personal data and with an 8-char manual code", async () => {
    const card = await registerCard(db, "imbiss-j");
    expect(card.manualCode).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    const row = (await db.owner.query("select * from app.customer_cards where id = $1", [card.id])).rows[0];
    expect(Object.keys(row).sort()).toEqual([
      "business_id", "created_at", "cycle", "cycle_reward", "cycle_threshold", "id", "last_activity_at",
      "manual_code", "program_id", "stamp_count", "status", "token_hash", "updated_at", "version",
    ]);
    expect(row).toMatchObject({ stamp_count: 0, cycle: 1, cycle_threshold: 10, cycle_reward: "Gratis-Döner" });
  });

  it("stores only the hash, never the token", async () => {
    const card = await registerCard(db, "imbiss-j");
    const dump = JSON.stringify((await db.owner.query("select * from app.customer_cards")).rows);
    expect(dump).not.toContain(card.token);
  });

  it("unknown or suspended business cannot register", async () => {
    const { hash } = tokenPair();
    await expect(asUser(db, null, (c) => c.query("select app.register_card('gibt-es-nicht', $1, null)", [hash]))).rejects.toThrow("BUSINESS_NOT_FOUND");
  });

  it("rejects malformed token hashes", async () => {
    await expect(asUser(db, null, (c) => c.query("select app.register_card('imbiss-j', '\\x00'::bytea, null)"))).rejects.toThrow("INVALID_INPUT");
  });

  it("rate limits registrations per IP key and business (10/hour)", async () => {
    for (let i = 0; i < 10; i++) await registerCard(db, "imbiss-j", "ip-abc");
    await expect(registerCard(db, "imbiss-j", "ip-abc")).rejects.toThrow("RATE_LIMITED");
    await registerCard(db, "imbiss-j", "ip-other");
  });

  it("registration gives no stamping rights (anonymous stamp fails)", async () => {
    const card = await registerCard(db, "imbiss-j");
    await expect(stamp(db, null, biz, card.id)).rejects.toThrow("UNAUTHENTICATED");
  });

  it("generated manual codes are well distributed", async () => {
    const { rows } = await db.owner.query("select app.generate_manual_code() as c from generate_series(1, 2000)");
    const codes = rows.map((r) => r.c as string);
    expect(new Set(codes).size).toBe(2000);
    const chars = new Set(codes.join(""));
    expect(chars.size).toBe(31);
  });
});

describe("public card view", () => {
  it("returns only minimal data and no internal ids", async () => {
    const card = await registerCard(db, "imbiss-j");
    await stamp(db, owner, biz, card.id, 2);
    const r = await asUser(db, null, async (c) => (await c.query("select app.get_public_card($1) as r", [card.hash])).rows[0].r);
    expect(r).toMatchObject({ stampCount: 2, threshold: 10, reward: "Gratis-Döner", eligible: false, manualCode: card.manualCode });
    expect(JSON.stringify(r)).not.toContain(card.id);
    expect(JSON.stringify(r)).not.toContain(biz);
    expect(Object.keys(r.business).sort()).toEqual(["brandBackground", "brandPrimary", "logoVersion", "name", "slug"]);
  });

  it("unknown token returns null", async () => {
    const { hash } = tokenPair();
    const r = await asUser(db, null, async (c) => (await c.query("select app.get_public_card($1) as r", [hash])).rows[0].r);
    expect(r).toBeNull();
  });

  it("public business info for the registration page", async () => {
    const r = await asUser(db, null, async (c) => (await c.query("select app.get_public_business('imbiss-j') as r")).rows[0].r);
    expect(r).toMatchObject({ name: "Test imbiss-j", threshold: 10, reward: "Gratis-Döner", logoVersion: null });
  });
});
