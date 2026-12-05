import type { Metadata } from "next";
import { withActor } from "@/server/db";
import { requireMembership } from "@/server/session";
import { Scanner } from "./Scanner";

export const metadata: Metadata = { title: "Scannen" };

export default async function ScanPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const { user, business } = await requireMembership(businessId);
  const maxPerAction = await withActor(user.id, async (c) =>
    (await c.query<{ m: number }>("select max_stamps_per_action as m from app.loyalty_programs where business_id = $1 and active", [business.id])).rows[0]?.m ?? 1,
  );
  return <Scanner businessId={business.id} maxPerAction={maxPerAction} />;
}
