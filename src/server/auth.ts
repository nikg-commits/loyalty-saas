import "server-only";
import { createAuth, type Auth } from "./auth-core";
import { serverEnv } from "./env";

const g = globalThis as unknown as { __auth?: Auth };

export function getAuth(): Auth {
  if (!g.__auth) {
    const env = serverEnv();
    g.__auth = createAuth({ databaseUrl: env.DATABASE_URL_AUTH, secret: env.BETTER_AUTH_SECRET, baseURL: env.BETTER_AUTH_URL });
  }
  return g.__auth;
}
