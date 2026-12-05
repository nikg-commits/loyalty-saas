// Better Auth instance factory without Next.js-specific imports, so admin scripts can use it.
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import pg from "pg";
import { authBaseOptions } from "./auth-options";
import { betterAuthIpHeaders } from "./client-ip";

export function createAuth(opts: { databaseUrl: string; secret: string; baseURL: string }) {
  return betterAuth({
    ...authBaseOptions,
    secret: opts.secret,
    baseURL: opts.baseURL,
    // Separate role with access to schema "auth" only.
    database: new pg.Pool({ connectionString: opts.databaseUrl, options: "-c search_path=auth", max: 5 }),
    plugins: [nextCookies()],
    // Never read a client-controlled IP header unless TRUST_PROXY=1 (client-ip.ts).
    advanced: { ipAddress: { ipAddressHeaders: betterAuthIpHeaders() } },
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** Creates an e-mail/password account. Self sign-up is disabled, so this is the only way in. */
export async function createCredentialUser(auth: Auth, input: { email: string; name: string; password: string }): Promise<string> {
  const ctx = await auth.$context;
  const email = input.email.trim().toLowerCase();
  const { minPasswordLength, maxPasswordLength } = authBaseOptions.emailAndPassword;
  if (input.password.length < minPasswordLength || input.password.length > maxPasswordLength) {
    throw new Error("PASSWORD_LENGTH");
  }
  if (await ctx.internalAdapter.findUserByEmail(email)) throw new Error("EMAIL_TAKEN");
  const hash = await ctx.password.hash(input.password);
  const user = await ctx.internalAdapter.createUser({ email, name: input.name.trim(), emailVerified: false }, { method: "email-password" });
  await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
  return user.id;
}
