// Per-account login throttling around Better Auth's sign-in endpoint (SECURITY.md G3).
// Better Auth limits per IP; this adds a limit per e-mail address that an attacker
// cannot escape by switching IPs. Pure logic, storage is injected (see route.ts).
import crypto from "node:crypto";

export interface LoginThrottleStore {
  isBlocked(accountKey: string): Promise<boolean>;
  recordFailure(accountKey: string): Promise<void>;
}

/** HMAC of the normalised e-mail. The address itself is never stored for throttling. */
export function loginAccountKey(email: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(`login:${email.trim().toLowerCase()}`).digest("base64url").slice(0, 32);
}

/** True for Better Auth's e-mail sign-in path, robust against trailing slashes, case and encoding. */
export function isEmailSignInPath(url: string): boolean {
  let path = new URL(url).pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    // keep the raw path
  }
  return path.toLowerCase().replace(/\/+$/, "").endsWith("/sign-in/email");
}

export async function throttledSignIn(
  request: Request,
  handler: (r: Request) => Promise<Response>,
  store: LoginThrottleStore,
  secret: string,
): Promise<Response> {
  let email: unknown;
  try {
    email = ((await request.clone().json()) as { email?: unknown } | null)?.email;
  } catch {
    // Malformed body: Better Auth rejects it with 400.
  }
  if (typeof email !== "string" || email.length === 0 || email.length > 320) return handler(request);

  const key = loginAccountKey(email, secret);
  if (await store.isBlocked(key)) {
    return Response.json(
      { code: "TOO_MANY_ATTEMPTS", message: "Too many failed sign-in attempts. Try again later." },
      { status: 429, headers: { "Retry-After": "900", "Cache-Control": "no-store" } },
    );
  }
  const response = await handler(request);
  if (response.status === 401) {
    try {
      await store.recordFailure(key);
    } catch (e) {
      // Never turn a failed login into a 500; log without request data.
      console.error("[login-throttle] could not record failure:", (e as Error)?.name);
    }
  }
  return response;
}
