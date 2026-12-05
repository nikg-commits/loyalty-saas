"use server";

import { z } from "zod";
import { extractTokenFromScan, normalizeManualCode } from "@/lib/codes";
import type { StaffCardState } from "@/lib/types";
import { hashCardToken } from "@/server/card-token";
import { callJson } from "@/server/db";
import { fail, safeAction, type ActionResult } from "@/server/errors";
import { getCurrentUser } from "@/server/session";

const uuid = z.uuid();

// Authorisation happens inside the database functions (membership, role, business status)
// for every single call. The session only tells us who is acting.

export async function lookupCardAction(
  businessId: string,
  input: { kind: "scan" | "code"; value: string },
): Promise<ActionResult<StaffCardState>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (!uuid.safeParse(businessId).success || typeof input?.value !== "string") return fail("INVALID_INPUT");
  let tokenHash: Buffer | null = null;
  let code: string | null = null;
  if (input.kind === "scan") {
    const token = extractTokenFromScan(input.value);
    if (!token) return fail("CARD_NOT_FOUND");
    tokenHash = hashCardToken(token);
  } else {
    code = normalizeManualCode(input.value);
    if (!code) return fail("INVALID_INPUT");
  }
  const result = await safeAction(() =>
    callJson<StaffCardState | null>(user.id, "select app.find_card($1, $2, $3) as r", [businessId, tokenHash, code]),
  );
  if (result.ok && !result.data) return fail("CARD_NOT_FOUND");
  return result as ActionResult<StaffCardState>;
}

export async function addStampsAction(businessId: string, cardId: string, delta: number, idempotencyKey: string): Promise<ActionResult<StaffCardState>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (!uuid.safeParse(businessId).success || !uuid.safeParse(cardId).success || !uuid.safeParse(idempotencyKey).success) return fail("INVALID_INPUT");
  if (!Number.isInteger(delta)) return fail("INVALID_DELTA");
  return safeAction(() =>
    callJson<StaffCardState>(user.id, "select app.add_stamps($1, $2, $3, $4) as r", [businessId, cardId, delta, idempotencyKey]),
  );
}

export async function redeemAction(businessId: string, cardId: string, idempotencyKey: string): Promise<ActionResult<StaffCardState>> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (!uuid.safeParse(businessId).success || !uuid.safeParse(cardId).success || !uuid.safeParse(idempotencyKey).success) return fail("INVALID_INPUT");
  return safeAction(() =>
    callJson<StaffCardState>(user.id, "select app.redeem_reward($1, $2, $3) as r", [businessId, cardId, idempotencyKey]),
  );
}
