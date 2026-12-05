// Gate G2: anonymous, suspended and removed staff cannot stamp or redeem; role limits.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createBusiness, createTestDb, createUser, registerCard, redeem, stamp, type TestDb } from "./helpers";

let db: TestDb;
let biz: string, owner: string, employee: string, suspended: string, removed: string, stranger: string;
let card: Awaited<ReturnType<typeof registerCard>>;

beforeAll(async () => {
  db = await createTestDb();
  biz = await createBusiness(db, "eis-c", { threshold: 2 });
  owner = await createUser(db, "owner");
  employee = await createUser(db, "employee");
  suspended = await createUser(db, "suspended");
  removed = await createUser(db, "removed");
  stranger = await createUser(db, "stranger");
  await addMember(db, biz, owner, "owner");
  await addMember(db, biz, employee, "employee");
  await addMember(db, biz, suspended, "employee", "suspended");
  await addMember(db, biz, removed, "employee", "removed");
  card = await registerCard(db, "eis-c");
});
afterAll(() => db.drop());

describe("G2 who may book", () => {
  it("anonymous cannot stamp or redeem", async () => {
    await expect(stamp(db, null, biz, card.id)).rejects.toThrow("UNAUTHENTICATED");
    await expect(redeem(db, null, biz, card.id)).rejects.toThrow("UNAUTHENTICATED");
  });

  it.each([["suspended"], ["removed"], ["stranger"]])("%s user cannot stamp, redeem or look up cards", async (who) => {
    const id = { suspended, removed, stranger }[who]!;
    await expect(stamp(db, id, biz, card.id)).rejects.toThrow("FORBIDDEN");
    await expect(redeem(db, id, biz, card.id)).rejects.toThrow("FORBIDDEN");
    await expect(asUser(db, id, (c) => c.query("select app.find_card($1, null, $2)", [biz, card.manualCode]))).rejects.toThrow("FORBIDDEN");
  });

  it("employee can stamp and redeem", async () => {
    await stamp(db, employee, biz, card.id, 2);
    const r = await redeem(db, employee, biz, card.id);
    expect(r.redeemedReward).toBe("Gratis-Kaffee");
  });

  it("suspending an employee takes effect on the very next action", async () => {
    const temp = await createUser(db, "temp");
    await asUser(db, owner, (c) => c.query("select app.add_employee($1, $2)", [biz, temp]));
    await stamp(db, temp, biz, card.id);
    await asUser(db, owner, (c) => c.query("select app.set_employee_status($1, $2, 'suspended')", [biz, temp]));
    await expect(stamp(db, temp, biz, card.id)).rejects.toThrow("FORBIDDEN");
    await asUser(db, owner, (c) => c.query("select app.set_employee_status($1, $2, 'active')", [biz, temp]));
    await stamp(db, temp, biz, card.id);
  });

  it("a suspended business blocks all staff actions", async () => {
    const biz2 = await createBusiness(db, "gesperrt-d");
    const o2 = await createUser(db, "o2");
    await addMember(db, biz2, o2, "owner");
    const c2 = await registerCard(db, "gesperrt-d");
    await db.owner.query("update app.businesses set status = 'suspended' where id = $1", [biz2]);
    await expect(stamp(db, o2, biz2, c2.id)).rejects.toThrow("FORBIDDEN");
    const pub = await asUser(db, null, async (c) => (await c.query("select app.get_public_card($1) as r", [c2.hash])).rows[0].r);
    expect(pub).toBeNull();
  });

  it("employee cannot use owner functions", async () => {
    for (const sql of [
      "select app.update_program($1, 5, 'x', 1, null)",
      "select app.update_branding($1, 'x', '#000000', '#ffffff')",
      "select app.business_stats($1)",
      "select * from app.list_team($1)",
      "select app.get_business_settings($1)",
    ]) {
      await expect(asUser(db, employee, (c) => c.query(sql, [biz])), sql).rejects.toThrow("FORBIDDEN");
    }
    await expect(asUser(db, employee, (c) => c.query("select app.set_employee_status($1, $2, 'suspended')", [biz, suspended]))).rejects.toThrow("FORBIDDEN");
  });

  it("owner cannot demote or suspend another owner through employee management", async () => {
    const owner2 = await createUser(db, "owner2");
    await addMember(db, biz, owner2, "owner");
    await expect(asUser(db, owner, (c) => c.query("select app.set_employee_status($1, $2, 'suspended')", [biz, owner2]))).rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("employee only reads audit logs of nobody", async () => {
    const n = await asUser(db, employee, async (c) => (await c.query("select 1 from app.audit_logs")).rowCount);
    expect(n).toBe(0);
    const m = await asUser(db, owner, async (c) => (await c.query("select 1 from app.audit_logs")).rowCount);
    expect(m).toBeGreaterThan(0);
  });
});
