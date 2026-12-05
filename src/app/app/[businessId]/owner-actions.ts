"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { detectImageMime, MAX_LOGO_BYTES } from "@/lib/image";
import { getAuth } from "@/server/auth";
import { createCredentialUser } from "@/server/auth-core";
import { withActor } from "@/server/db";
import { fail, safeAction, toErrorCode, type ActionResult } from "@/server/errors";
import { getCurrentUser, myBusinesses } from "@/server/session";

// Every function here is also authorised inside the database (owner role required).

const uuid = z.uuid();
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

async function owner(businessId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  if (!uuid.safeParse(businessId).success) return null;
  return user;
}

const brandingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  brandPrimary: hex,
  brandBackground: hex,
});

export async function updateBrandingAction(businessId: string, input: z.input<typeof brandingSchema>): Promise<ActionResult<null>> {
  const user = await owner(businessId);
  if (!user) return fail("UNAUTHENTICATED");
  const parsed = brandingSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  const r = await safeAction(async () => {
    await withActor(user.id, (c) =>
      c.query("select app.update_branding($1, $2, $3, $4)", [businessId, parsed.data.name, parsed.data.brandPrimary, parsed.data.brandBackground]),
    );
    return null;
  });
  revalidatePath(`/app/${businessId}`, "layout");
  return r;
}

const programSchema = z.object({
  threshold: z.number().int().min(2).max(50),
  reward: z.string().trim().min(1).max(120),
  maxStampsPerAction: z.number().int().min(1).max(5),
  maxStampsPerDay: z.number().int().min(1).max(50).nullable(),
});

export async function updateProgramAction(businessId: string, input: z.input<typeof programSchema>): Promise<ActionResult<{ rulesVersion: number }>> {
  const user = await owner(businessId);
  if (!user) return fail("UNAUTHENTICATED");
  const parsed = programSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  const p = parsed.data;
  const r = await safeAction(async () => {
    const v = await withActor(user.id, async (c) =>
      (await c.query<{ v: number }>("select app.update_program($1, $2, $3, $4, $5) as v", [businessId, p.threshold, p.reward, p.maxStampsPerAction, p.maxStampsPerDay])).rows[0].v,
    );
    return { rulesVersion: v };
  });
  revalidatePath(`/app/${businessId}`, "layout");
  return r;
}

export async function uploadLogoAction(businessId: string, form: FormData): Promise<ActionResult<null>> {
  const user = await owner(businessId);
  if (!user) return fail("UNAUTHENTICATED");
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_LOGO_BYTES) return fail("INVALID_INPUT");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectImageMime(bytes);
  if (!mime) return fail("INVALID_INPUT");
  const r = await safeAction(async () => {
    await withActor(user.id, (c) => c.query("select app.set_logo($1, $2, $3)", [businessId, Buffer.from(bytes), mime]));
    return null;
  });
  revalidatePath(`/app/${businessId}`, "layout");
  return r;
}

export async function removeLogoAction(businessId: string): Promise<ActionResult<null>> {
  const user = await owner(businessId);
  if (!user) return fail("UNAUTHENTICATED");
  const r = await safeAction(async () => {
    await withActor(user.id, (c) => c.query("select app.set_logo($1, null, null)", [businessId]));
    return null;
  });
  revalidatePath(`/app/${businessId}`, "layout");
  return r;
}

const employeeSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().max(200),
});

/** Creates an employee account with a one-time initial password that is shown once to the owner. */
export async function createEmployeeAction(businessId: string, input: z.input<typeof employeeSchema>): Promise<ActionResult<{ email: string; password: string }>> {
  const user = await owner(businessId);
  if (!user) return fail("UNAUTHENTICATED");
  const parsed = employeeSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  // Check ownership before creating an account, so that no orphan accounts can be created.
  const mine = await myBusinesses(user.id);
  if (!mine.some((b) => b.id === businessId && b.role === "owner")) return fail("FORBIDDEN");
  const password = crypto.randomBytes(12).toString("base64url");
  try {
    const userId = await createCredentialUser(getAuth(), { email: parsed.data.email, name: parsed.data.name, password });
    await withActor(user.id, (c) => c.query("select app.add_employee($1, $2)", [businessId, userId]));
  } catch (e) {
    const code = (e as Error).message === "EMAIL_TAKEN" ? "EMAIL_TAKEN" : toErrorCode(e);
    return fail(code);
  }
  revalidatePath(`/app/${businessId}/team`);
  return { ok: true, data: { email: parsed.data.email.toLowerCase(), password } };
}

export async function setEmployeeStatusAction(businessId: string, userId: string, status: "active" | "suspended" | "removed"): Promise<ActionResult<null>> {
  const user = await owner(businessId);
  if (!user) return fail("UNAUTHENTICATED");
  if (typeof userId !== "string" || userId.length > 100 || !["active", "suspended", "removed"].includes(status)) return fail("INVALID_INPUT");
  const r = await safeAction(async () => {
    await withActor(user.id, (c) => c.query("select app.set_employee_status($1, $2, $3)", [businessId, userId, status]));
    return null;
  });
  revalidatePath(`/app/${businessId}/team`);
  return r;
}
