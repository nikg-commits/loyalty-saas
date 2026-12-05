import "server-only";
import crypto from "node:crypto";
import { serverEnv } from "./env";

export function newCardToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashCardToken(token: string): Buffer {
  return crypto.createHash("sha256").update(token).digest();
}

/** Pseudonymous rate-limit key for an IP address (HMAC, truncated). Never stored in clear.
 *  Get the address from resolveClientIp() in client-ip.ts. */
export function ipKey(ip: string | null): string | null {
  if (!ip) return null;
  return crypto.createHmac("sha256", serverEnv().IP_HASH_SECRET).update(ip).digest("base64url").slice(0, 22);
}
