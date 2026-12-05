import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAuth } from "./auth";
import { withActor } from "./db";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface MyBusiness {
  id: string;
  name: string;
  slug: string;
  role: "owner" | "employee";
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  return { id: session.user.id, email: session.user.email, name: session.user.name };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function myBusinesses(userId: string): Promise<MyBusiness[]> {
  return withActor(userId, async (c) => (await c.query<MyBusiness>("select * from app.my_businesses()")).rows);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: string): boolean {
  return UUID_RE.test(v);
}

/** For page rendering only. Every mutation is checked again inside the database. */
export async function requireMembership(businessId: string, opts: { ownerOnly?: boolean } = {}) {
  const user = await requireUser();
  if (!isUuid(businessId)) notFound();
  const businesses = await myBusinesses(user.id);
  const business = businesses.find((b) => b.id === businessId);
  if (!business || (opts.ownerOnly && business.role !== "owner")) notFound();
  return { user, business, businesses };
}
