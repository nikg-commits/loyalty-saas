// Pure helpers for card tokens and manual codes. Safe for client and server.

/** 32 random bytes, base64url without padding. */
export const CARD_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
export const MANUAL_CODE_RE = /^[2-9A-HJKMNP-Z]{8}$/;

/**
 * Extracts the card token from scanned QR content. Accepts the card URL
 * (https://host/k#<token>) or a bare token. Anything else returns null.
 */
export function extractTokenFromScan(text: string): string | null {
  const trimmed = text.trim();
  const hashIndex = trimmed.lastIndexOf("#");
  const candidate = hashIndex >= 0 ? trimmed.slice(hashIndex + 1) : trimmed;
  return CARD_TOKEN_RE.test(candidate) ? candidate : null;
}

/** Accepts "abcd-efgh", "ABCD EFGH" etc. Returns the canonical 8-char code or null. */
export function normalizeManualCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  return MANUAL_CODE_RE.test(code) ? code : null;
}

export function formatManualCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function cardUrl(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/$/, "")}/k#${token}`;
}
