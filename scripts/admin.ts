// Platform admin tasks (MVP: no admin UI). Runs with the owner connection from .env.local
// or from the environment. Examples:
//   npm run admin -- create-business --name "Café Muster" --slug cafe-muster --owner-email inhaber@example.test --threshold 10 --reward "Gratis-Kaffee"
//   npm run admin -- set-business-status --slug cafe-muster --status suspended
//   npm run admin -- reset-password --email inhaber@example.test
import crypto from "node:crypto";
import fs from "node:fs";
import { parseArgs } from "node:util";
import pg from "pg";
import { createAuth, createCredentialUser } from "../src/server/auth-core";
import { ensureLocalEnv } from "./local-env";

if (fs.existsSync(".env.local")) ensureLocalEnv();
const [command, ...rest] = process.argv.slice(2);
const { values } = parseArgs({
  args: rest,
  options: {
    name: { type: "string" }, slug: { type: "string" }, "owner-email": { type: "string" }, "owner-name": { type: "string" },
    threshold: { type: "string" }, reward: { type: "string" }, status: { type: "string" }, email: { type: "string" },
  },
});

const auth = createAuth({ databaseUrl: process.env.DATABASE_URL_AUTH!, secret: process.env.BETTER_AUTH_SECRET!, baseURL: process.env.BETTER_AUTH_URL! });
const db = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER });
await db.connect();
const password = () => crypto.randomBytes(12).toString("base64url");

try {
  if (command === "create-business") {
    const { name, slug, reward } = values;
    const ownerEmail = values["owner-email"];
    if (!name || !slug || !ownerEmail || !reward) throw new Error("--name, --slug, --owner-email und --reward sind Pflicht");
    await db.query("begin");
    const { rows } = await db.query<{ id: string }>("insert into app.businesses (name, slug) values ($1, $2) returning id", [name, slug]);
    await db.query(
      "insert into app.loyalty_programs (business_id, rules_version, threshold, reward_description) values ($1, 1, $2, $3)",
      [rows[0].id, Number(values.threshold ?? 10), reward],
    );
    const pw = password();
    const userId = await createCredentialUser(auth, { email: ownerEmail, name: values["owner-name"] ?? name, password: pw });
    await db.query("insert into app.memberships (business_id, user_id, role) values ($1, $2, 'owner')", [rows[0].id, userId]);
    await db.query("insert into app.audit_logs (business_id, actor_id, event_type, subject_id) values ($1, 'platform-admin', 'business.created', $1)", [rows[0].id]);
    await db.query("commit");
    console.log(`Händler angelegt: ${name} (/r/${slug})\nOwner-Login: ${ownerEmail}\nInitiales Passwort (einmalig persönlich übergeben): ${pw}`);
  } else if (command === "set-business-status") {
    if (!values.slug || !["active", "suspended", "terminated"].includes(values.status ?? "")) throw new Error("--slug und --status active|suspended|terminated");
    const r = await db.query("update app.businesses set status = $2, updated_at = now() where slug = $1 returning id", [values.slug, values.status]);
    if (!r.rowCount) throw new Error("Händler nicht gefunden");
    await db.query("insert into app.audit_logs (business_id, actor_id, event_type, metadata) values ($1, 'platform-admin', 'business.status_changed', $2)", [r.rows[0].id, { status: values.status }]);
    console.log("Status geändert.");
  } else if (command === "reset-password") {
    if (!values.email) throw new Error("--email fehlt");
    const ctx = await auth.$context;
    const user = await ctx.internalAdapter.findUserByEmail(values.email.toLowerCase());
    if (!user) throw new Error("Konto nicht gefunden");
    const pw = password();
    await ctx.internalAdapter.updatePassword(user.user.id, await ctx.password.hash(pw));
    await ctx.internalAdapter.deleteUserSessions(user.user.id);
    console.log(`Neues Passwort (einmalig persönlich übergeben): ${pw}`);
  } else {
    console.log("Befehle: create-business | set-business-status | reset-password (Details im Kopf von scripts/admin.ts)");
  }
} finally {
  await db.end();
  process.exit(0);
}
