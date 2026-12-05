import { CARD_TOKEN_RE } from "@/lib/codes";
import { hashCardToken, ipKey } from "@/server/card-token";
import { resolveClientIp } from "@/server/client-ip";
import { withActor } from "@/server/db";

const NO_STORE = { "Cache-Control": "no-store" };

// Public card view. The token travels in the POST body (never in a URL), so it
// does not end up in access logs or Referer headers.
export async function POST(request: Request) {
  let token: unknown;
  try {
    token = (await request.json())?.token;
  } catch {
    return Response.json({ error: "INVALID_INPUT" }, { status: 400 });
  }
  if (typeof token !== "string" || !CARD_TOKEN_RE.test(token)) {
    return Response.json({ error: "INVALID_INPUT" }, { status: 400 });
  }
  const ip = ipKey(resolveClientIp(request.headers));
  const result = await withActor(null, async (c) => {
    // Per-IP limit only when the IP is trustworthy (TRUST_PROXY=1); otherwise the hoster/WAF limits.
    if (ip && !(await c.query<{ r: boolean }>("select app.public_card_rate_ok($1) as r", [ip])).rows[0].r) {
      return "RATE_LIMITED" as const;
    }
    return (await c.query<{ r: Record<string, unknown> | null }>("select app.get_public_card($1) as r", [hashCardToken(token)])).rows[0]?.r ?? null;
  });
  if (result === "RATE_LIMITED") {
    return Response.json({ error: "RATE_LIMITED" }, { status: 429, headers: { ...NO_STORE, "Retry-After": "60" } });
  }
  if (!result) return Response.json({ error: "CARD_NOT_FOUND" }, { status: 404, headers: NO_STORE });
  return Response.json(result, { headers: NO_STORE });
}
