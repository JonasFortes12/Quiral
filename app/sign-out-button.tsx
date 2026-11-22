"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="min-h-12 rounded border px-4"
      onClick={async () => {
        await createClient().auth.signOut();
        router.replace("/login");
        router.refresh();
      }}
    >
      {strings.home.signOut}
    </button>
  );
}
