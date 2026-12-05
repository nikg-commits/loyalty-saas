// Client IP resolution for rate limiting (SECURITY.md G3, residual risk 2).
//
// A Next.js route cannot see the TCP peer address, only headers, and every header can be
// forged by the client. We therefore trust exactly one header, and only when the operator
// declares that a reverse proxy in front of the app overwrites it (TRUST_PROXY=1).
// The same rule is used for Better Auth's login limits and for our own buckets.
//
// No "server-only" import: admin scripts load this through auth-core.ts.
import { isIP } from "node:net";

export interface ClientIpConfig {
  trustProxy: boolean;
  /** Lower-case header name set by the proxy, e.g. x-real-ip (nginx/Vercel) or cf-connecting-ip. */
  header: string;
}

export function clientIpConfig(env: Record<string, string | undefined> = process.env): ClientIpConfig {
  return {
    trustProxy: env.TRUST_PROXY === "1",
    header: (env.CLIENT_IP_HEADER || "x-real-ip").trim().toLowerCase(),
  };
}

/**
 * Returns the client IP, or null if it cannot be determined safely.
 * A header with several addresses is rejected: a proxy that appends instead of
 * overwriting would let the client choose the leftmost entry.
 * IPv6 addresses are reduced to their /64 prefix, because one end user usually
 * controls a whole /64 and could otherwise rotate through addresses.
 */
export function resolveClientIp(h: Headers, cfg: ClientIpConfig = clientIpConfig()): string | null {
  if (!cfg.trustProxy) return null;
  const raw = h.get(cfg.header)?.trim();
  if (!raw || raw.includes(",")) return null;
  const mapped = raw.toLowerCase().startsWith("::ffff:") ? raw.slice(7) : raw;
  const version = isIP(mapped);
  if (version === 4) return mapped;
  if (version === 6) return ipv6Prefix64(mapped);
  return null;
}

function ipv6Prefix64(ip: string): string {
  const [head, tail] = ip.toLowerCase().split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  // An embedded IPv4 suffix occupies two 16-bit groups.
  const width = (groups: string[]) => groups.reduce((n, g) => n + (g.includes(".") ? 2 : 1), 0);
  const zeros = tail === undefined ? 0 : 8 - width(headGroups) - width(tailGroups);
  const groups = [...headGroups, ...Array<string>(Math.max(zeros, 0)).fill("0"), ...tailGroups];
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":")}::/64`;
}

/** Better Auth equivalent: with an empty list it never reads a client-controlled header. */
export function betterAuthIpHeaders(cfg: ClientIpConfig = clientIpConfig()): string[] {
  return cfg.trustProxy ? [cfg.header] : [];
}
