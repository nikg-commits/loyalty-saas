import type { BetterAuthOptions } from "better-auth";

// Shared Better Auth settings (ADR-010). The database connection is added in auth.ts.
// Self sign-up is disabled: accounts are created by the platform admin (owners)
// or by an owner (employees) through server code.
export const authBaseOptions = {
  appName: "Loyalty SaaS",
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    // 12+ characters (generated passwords have 16). User-chosen since password change exists.
    minPasswordLength: 12,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      // Per client IP (see client-ip.ts). A per-account limit is added in app/api/auth/[...all]/route.ts.
      "/sign-in/email": { window: 60, max: 10 },
      // Requires a session; limits guessing the current password with a stolen session.
      "/change-password": { window: 300, max: 5 },
    },
  },
  telemetry: { enabled: false },
} satisfies BetterAuthOptions;
