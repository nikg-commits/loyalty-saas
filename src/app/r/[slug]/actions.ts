"use server";

import { headers } from "next/headers";
import { hashCardToken, ipKey, newCardToken } from "@/server/card-token";
import { resolveClientIp } from "@/server/client-ip";
import { withActor } from "@/server/db";
import { fail, safeAction, type ActionResult } from "@/server/errors";

export async function registerCardAction(slug: string): Promise<ActionResult<{ token: string }>> {
  if (typeof slug !== "string" || !/^[a-z0-9-]{3,40}$/.test(slug)) return fail("BUSINESS_NOT_FOUND");
  const ip = ipKey(resolveClientIp(await headers()));
  return safeAction(async () => {
    const token = newCardToken();
    await withActor(null, (c) => c.query("select app.register_card($1, $2, $3)", [slug, hashCardToken(token), ip]));
    return { token };
  });
}
