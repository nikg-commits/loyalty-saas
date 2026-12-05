// Unit tests for client IP resolution and per-account login throttling (SECURITY.md G3).
import { describe, expect, it, vi } from "vitest";
import { betterAuthIpHeaders, clientIpConfig, resolveClientIp } from "./client-ip";
import { isEmailSignInPath, loginAccountKey, throttledSignIn, type LoginThrottleStore } from "./login-throttle";

const trusted = { trustProxy: true, header: "x-real-ip" };
const h = (init: Record<string, string>) => new Headers(init);

describe("resolveClientIp", () => {
  it("ignores every header unless a trusted proxy is configured", () => {
    const cfg = { trustProxy: false, header: "x-real-ip" };
    expect(resolveClientIp(h({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "203.0.113.7" }), cfg)).toBeNull();
    expect(betterAuthIpHeaders(cfg)).toEqual([]);
  });

  it("reads only the configured header", () => {
    expect(resolveClientIp(h({ "x-real-ip": "203.0.113.7" }), trusted)).toBe("203.0.113.7");
    expect(resolveClientIp(h({ "x-forwarded-for": "203.0.113.7" }), trusted)).toBeNull();
    expect(betterAuthIpHeaders(trusted)).toEqual(["x-real-ip"]);
  });

  it("rejects lists (client-prepended entries) and garbage", () => {
    expect(resolveClientIp(h({ "x-real-ip": "1.2.3.4, 203.0.113.7" }), trusted)).toBeNull();
    expect(resolveClientIp(h({ "x-real-ip": "not-an-ip" }), trusted)).toBeNull();
    expect(resolveClientIp(h({ "x-real-ip": "" }), trusted)).toBeNull();
  });

  it("collapses IPv6 to the /64 prefix and unwraps IPv4-mapped addresses", () => {
    expect(resolveClientIp(h({ "x-real-ip": "2001:db8:1:2:aaaa:bbbb:cccc:dddd" }), trusted)).toBe("2001:db8:1:2::/64");
    expect(resolveClientIp(h({ "x-real-ip": "2001:db8:1:2::1" }), trusted)).toBe("2001:db8:1:2::/64");
    expect(resolveClientIp(h({ "x-real-ip": "2001:db8::1" }), trusted)).toBe("2001:db8:0:0::/64");
    expect(resolveClientIp(h({ "x-real-ip": "::ffff:198.51.100.4" }), trusted)).toBe("198.51.100.4");
  });

  it("reads TRUST_PROXY and CLIENT_IP_HEADER from the environment", () => {
    expect(clientIpConfig({})).toEqual({ trustProxy: false, header: "x-real-ip" });
    expect(clientIpConfig({ TRUST_PROXY: "1", CLIENT_IP_HEADER: "CF-Connecting-IP" })).toEqual({
      trustProxy: true,
      header: "cf-connecting-ip",
    });
  });
});

describe("login throttle", () => {
  const secret = "test-secret-0123456789";

  it("derives the same key for differently written e-mails and no clear text", () => {
    const a = loginAccountKey(" Inhaber@Cafe.test ", secret);
    expect(a).toBe(loginAccountKey("inhaber@cafe.test", secret));
    expect(a).not.toContain("inhaber");
    expect(a).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(loginAccountKey("inhaber@cafe.test", "other-secret-0123456")).not.toBe(a);
  });

  it("recognises sign-in paths in all spellings", () => {
    expect(isEmailSignInPath("http://x/api/auth/sign-in/email")).toBe(true);
    expect(isEmailSignInPath("http://x/api/auth/sign-in/email/")).toBe(true);
    expect(isEmailSignInPath("http://x/api/auth/Sign-In/Email?x=1")).toBe(true);
    expect(isEmailSignInPath("http://x/api/auth/sign-in%2Femail")).toBe(true);
    expect(isEmailSignInPath("http://x/api/auth/sign-out")).toBe(false);
  });

  function memoryStore(): LoginThrottleStore & { failures: Map<string, number> } {
    const failures = new Map<string, number>();
    return {
      failures,
      isBlocked: async (k) => (failures.get(k) ?? 0) >= 10,
      recordFailure: async (k) => void failures.set(k, (failures.get(k) ?? 0) + 1),
    };
  }
  const req = (body: unknown) =>
    new Request("http://x/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  it("blocks an account after 10 failures, regardless of the password tried", async () => {
    const store = memoryStore();
    const wrong = vi.fn(async () => new Response(null, { status: 401 }));
    for (let i = 0; i < 10; i++) expect((await throttledSignIn(req({ email: "a@b.test", password: `x${i}` }), wrong, store, secret)).status).toBe(401);
    const right = vi.fn(async () => new Response(null, { status: 200 }));
    const blocked = await throttledSignIn(req({ email: "A@b.test", password: "correct" }), right, store, secret);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("900");
    expect(right).not.toHaveBeenCalled(); // the password is not even checked
    // other accounts are unaffected
    expect((await throttledSignIn(req({ email: "c@b.test", password: "p" }), right, store, secret)).status).toBe(200);
  });

  it("counts only failed logins and passes the untouched body to Better Auth", async () => {
    const store = memoryStore();
    const handler = vi.fn(async (r: Request) => {
      expect(await r.json()).toEqual({ email: "a@b.test", password: "pw" });
      return new Response(null, { status: 200 });
    });
    await throttledSignIn(req({ email: "a@b.test", password: "pw" }), handler, store, secret);
    expect(store.failures.size).toBe(0);
  });

  it("leaves malformed requests to Better Auth", async () => {
    const store = memoryStore();
    const handler = vi.fn(async () => new Response(null, { status: 400 }));
    const bad = new Request("http://x/api/auth/sign-in/email", { method: "POST", body: "{not json" });
    expect((await throttledSignIn(bad, handler, store, secret)).status).toBe(400);
    expect((await throttledSignIn(req({ email: 42 }), handler, store, secret)).status).toBe(400);
    expect(store.failures.size).toBe(0);
  });

  it("does not turn a failed login into a server error if recording fails", async () => {
    const store: LoginThrottleStore = { isBlocked: async () => false, recordFailure: async () => Promise.reject(new Error("db down")) };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await throttledSignIn(req({ email: "a@b.test", password: "x" }), async () => new Response(null, { status: 401 }), store, secret);
    expect(res.status).toBe(401);
    expect(String(spy.mock.calls[0])).not.toContain("a@b.test");
    spy.mockRestore();
  });
});
