import { z } from "zod";

const schema = z.object({
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  IP_HASH_SECRET: z.string().min(16),
  DATABASE_URL_RUNTIME: z.string().min(1),
  DATABASE_URL_AUTH: z.string().min(1),
});

export type ServerEnv = z.infer<typeof schema>;
let cached: ServerEnv | undefined;

/** Validated server environment. Lazy so that `next build` works without secrets. */
export function serverEnv(): ServerEnv {
  if (!cached) {
    cached = schema.parse(process.env);
    if (process.env.NODE_ENV === "production" && process.env.TRUST_PROXY !== "1") {
      // Without a trusted proxy header all clients share one login rate-limit bucket.
      console.warn("[env] TRUST_PROXY is not set: per-IP rate limits are disabled (see SECURITY.md).");
    }
  }
  return cached;
}
