"use client";

import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  }
  return (
    <button type="button" onClick={signOut} className="text-sm underline">
      Abmelden
    </button>
  );
}
