import type { Metadata } from "next";
import { callJson } from "@/server/db";
import { requireMembership } from "@/server/session";
import { SettingsForms, type BusinessSettings } from "./SettingsForms";

export const metadata: Metadata = { title: "Karte & Programm" };

export default async function SettingsPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const { user, business } = await requireMembership(businessId, { ownerOnly: true });
  const settings = await callJson<BusinessSettings>(user.id, "select app.get_business_settings($1) as r", [business.id]);
  return <SettingsForms businessId={business.id} settings={settings} />;
}
