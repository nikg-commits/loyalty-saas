// Gate G1: business A can neither read, change nor link objects of business B.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createBusiness, createTestDb, createUser, registerCard, redeem, stamp, type TestDb } from "./helpers";

let db: TestDb;
let bizA: string, bizB: string, ownerA: string, employeeA: string, ownerB: string;
let cardA: Awaited<ReturnType<typeof registerCard>>, cardB: Awaited<ReturnType<typeof registerCard>>;

beforeAll(async () => {
  db = await createTestDb();
  bizA = await createBusiness(db, "cafe-a", { threshold: 3 });
  bizB = await createBusiness(db, "barber-b", { threshold: 3 });
  ownerA = await createUser(db, "ownerA");
  employeeA = await createUser(db, "employeeA");
  ownerB = await createUser(db, "ownerB");
  await addMember(db, bizA, ownerA, "owner");
  await addMember(db, bizA, employeeA, "employee");
  await addMember(db, bizB, ownerB, "owner");
  cardA = await registerCard(db, "cafe-a");
  cardB = await registerCard(db, "barber-b");
  await stamp(db, ownerB, bizB, cardB.id, 3);
});
afterAll(() => db.drop());

describe("G1 read isolation via RLS", () => {
  const tables = ["businesses", "memberships", "loyalty_programs", "customer_cards", "stamp_transactions", "redemptions", "audit_logs"];

  it.each(tables)("owner A sees no rows of business B in app.%s", async (table) => {
    const col = table === "businesses" ? "id" : "business_id";
    const rows = await asUser(db, ownerA, async (c) => (await c.query(`select ${col} as b from app.${table}`)).rows);
    expect(rows.every((r) => r.b === bizA)).toBe(true);
  });

  it("employee A sees cards of A but not of B", async () => {
    const ids = await asUser(db, employeeA, async (c) => (await c.query("select id from app.customer_cards")).rows.map((r) => r.id));
    expect(ids).toContain(cardA.id);
    expect(ids).not.toContain(cardB.id);
  });

  it("anonymous runtime sees nothing", async () => {
    for (const t of tables) {
      const col = t === "businesses" ? "id" : "business_id";
      const n = await asUser(db, null, async (c) => (await c.query(`select ${col} from app.${t}`)).rowCount);
      expect(n, t).toBe(0);
    }
  });

  it("token_hash is never readable by the runtime role", async () => {
    await expect(asUser(db, ownerA, (c) => c.query("select token_hash from app.customer_cards"))).rejects.toThrow(/permission denied/);
  });

  it("other users' e-mails are not readable directly", async () => {
    await expect(asUser(db, ownerA, (c) => c.query(`select email from auth."user"`))).rejects.toThrow(/permission denied/);
  });
});

describe("G1 write isolation and manipulated IDs", () => {
  it("owner A cannot stamp B's card by passing B's card id with A's business", async () => {
    await expect(stamp(db, ownerA, bizA, cardB.id)).rejects.toThrow("CARD_NOT_FOUND");
  });

  it("owner A cannot stamp B's card by passing B's business id", async () => {
    await expect(stamp(db, ownerA, bizB, cardB.id)).rejects.toThrow("FORBIDDEN");
  });

  it("owner A cannot redeem B's full card", async () => {
    await expect(redeem(db, ownerA, bizA, cardB.id)).rejects.toThrow("CARD_NOT_FOUND");
    await expect(redeem(db, ownerA, bizB, cardB.id)).rejects.toThrow("FORBIDDEN");
  });

  it("manual code / token lookup of B's card from A returns nothing (no existence leak)", async () => {
    const byCode = await asUser(db, ownerA, async (c) =>
      (await c.query("select app.find_card($1, null, $2) as r", [bizA, cardB.manualCode])).rows[0].r);
    const byToken = await asUser(db, ownerA, async (c) =>
      (await c.query("select app.find_card($1, $2, null) as r", [bizA, cardB.hash])).rows[0].r);
    expect(byCode).toBeNull();
    expect(byToken).toBeNull();
  });

  it.each([
    ["get_business_settings", "select app.get_business_settings($1)"],
    ["business_stats", "select app.business_stats($1)"],
    ["list_team", "select * from app.list_team($1)"],
    ["update_branding", "select app.update_branding($1, 'Hacked', '#000000', '#ffffff')"],
    ["update_program", "select app.update_program($1, 2, 'x', 1, null)"],
    ["set_logo", "select app.set_logo($1, null, null)"],
  ])("owner A cannot call %s for business B", async (_name, sql) => {
    await expect(asUser(db, ownerA, (c) => c.query(sql, [bizB]))).rejects.toThrow("FORBIDDEN");
  });

  it("owner A cannot add an employee to B or change B's employees", async () => {
    await expect(asUser(db, ownerA, (c) => c.query("select app.add_employee($1, $2)", [bizB, employeeA]))).rejects.toThrow("FORBIDDEN");
    await expect(asUser(db, ownerA, (c) => c.query("select app.set_employee_status($1, $2, 'suspended')", [bizB, ownerB]))).rejects.toThrow("FORBIDDEN");
  });

  it("runtime role has no direct write access to any tenant table", async () => {
    const attempts = [
      ["update app.customer_cards set stamp_count = 99 where id = $1", [cardA.id]],
      ["insert into app.stamp_transactions (business_id, card_id, actor_id, idempotency_key, delta, cycle) values ($1, $2, 'x', gen_random_uuid(), 1, 1)", [bizA, cardA.id]],
      ["delete from app.redemptions where business_id = $1", [bizA]],
      ["update app.memberships set role = 'owner' where business_id = $1", [bizA]],
      ["insert into app.memberships (business_id, user_id, role) values ($1, $2, 'owner')", [bizB, ownerA]],
    ] as const;
    for (const [sql, params] of attempts) {
      await expect(asUser(db, ownerA, (c) => c.query(sql, [...params])), sql).rejects.toThrow(/permission denied/);
    }
  });

  it("composite foreign keys reject cross-tenant links even for the table owner", async () => {
    await expect(
      db.owner.query(
        "insert into app.stamp_transactions (business_id, card_id, actor_id, idempotency_key, delta, cycle) values ($1, $2, 'x', gen_random_uuid(), 1, 1)",
        [bizA, cardB.id],
      ),
    ).rejects.toThrow(/foreign key/);
    const progB = (await db.owner.query("select id from app.loyalty_programs where business_id = $1", [bizB])).rows[0].id;
    await expect(
      db.owner.query("update app.customer_cards set program_id = $1 where id = $2", [progB, cardA.id]),
    ).rejects.toThrow(/foreign key/);
  });

  it("B's data is unchanged after all attacks", async () => {
    const r = await db.owner.query("select stamp_count, cycle from app.customer_cards where id = $1", [cardB.id]);
    expect(r.rows[0]).toEqual({ stamp_count: 3, cycle: 1 });
    const b = await db.owner.query("select name from app.businesses where id = $1", [bizB]);
    expect(b.rows[0].name).toBe("Test barber-b");
  });
});
