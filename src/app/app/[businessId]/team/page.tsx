import type { Metadata } from "next";
import { withActor } from "@/server/db";
import { requireMembership } from "@/server/session";
import { TeamManager, type TeamMember } from "./TeamManager";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const { user, business } = await requireMembership(businessId, { ownerOnly: true });
  const members = await withActor(user.id, async (c) =>
    (await c.query<TeamMember>("select user_id as \"userId\", email, name, role, status from app.list_team($1)", [business.id])).rows,
  );
  return <TeamManager businessId={business.id} members={members} currentUserId={user.id} />;
}
