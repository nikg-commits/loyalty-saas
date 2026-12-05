// Synthetic demo data: two businesses, each with owner and employee. No real personal data.
import pg from "pg";
import { createAuth, createCredentialUser } from "../src/server/auth-core";

export const DEMO_PASSWORD = "demo-passwort-123";
export const DEMO_USERS = {
  ownerA: "inhaber@cafe-demo.test",
  employeeA: "team@cafe-demo.test",
  ownerB: "inhaber@barber-demo.test",
  employeeB: "team@barber-demo.test",
};

export async function seedDemo() {
  const owner = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER });
  await owner.connect();
  const auth = createAuth({
    databaseUrl: process.env.DATABASE_URL_AUTH!,
    secret: process.env.BETTER_AUTH_SECRET!,
    baseURL: process.env.BETTER_AUTH_URL!,
  });
  try {
    const exists = await owner.query("select 1 from app.businesses where slug = 'cafe-demo'");
    if (exists.rowCount) return;
    const businesses = [
      { slug: "cafe-demo", name: "Café Demo", primary: "#8a4b2a", background: "#f6ead8", threshold: 10, reward: "Gratis-Kaffee", ownerEmail: DEMO_USERS.ownerA, employeeEmail: DEMO_USERS.employeeA },
      { slug: "barber-demo", name: "Barber Demo", primary: "#1d3557", background: "#e9eef5", threshold: 8, reward: "Gratis-Bartpflege", ownerEmail: DEMO_USERS.ownerB, employeeEmail: DEMO_USERS.employeeB },
    ];
    for (const b of businesses) {
      const { rows } = await owner.query<{ id: string }>(
        "insert into app.businesses (name, slug, brand_primary, brand_background) values ($1, $2, $3, $4) returning id",
        [b.name, b.slug, b.primary, b.background],
      );
      const id = rows[0].id;
      await owner.query(
        "insert into app.loyalty_programs (business_id, rules_version, threshold, reward_description, max_stamps_per_action, max_stamps_per_day) values ($1, 1, $2, $3, 3, 10)",
        [id, b.threshold, b.reward],
      );
      const ownerId = await createCredentialUser(auth, { email: b.ownerEmail, name: `Inhaber ${b.name}`, password: DEMO_PASSWORD });
      const employeeId = await createCredentialUser(auth, { email: b.employeeEmail, name: `Team ${b.name}`, password: DEMO_PASSWORD });
      await owner.query("insert into app.memberships (business_id, user_id, role) values ($1, $2, 'owner'), ($1, $3, 'employee')", [id, ownerId, employeeId]);
    }
    console.log(`[seed] Demo-Händler angelegt. Logins: ${Object.values(DEMO_USERS).join(", ")} / Passwort: ${DEMO_PASSWORD}`);
  } finally {
    await owner.end();
  }
}
