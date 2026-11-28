"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="min-h-12 font-semibold text-drape underline underline-offset-[3px]"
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
