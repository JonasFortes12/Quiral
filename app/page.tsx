import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";
import { SignOutButton } from "./sign-out-button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-semibold">{strings.home.title}</h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">{strings.home.intro}</p>
      {/* Reads the session cookie: must stream inside Suspense with cacheComponents. */}
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Account />
      </Suspense>
      <p className="text-sm text-zinc-500">{strings.home.status}</p>
    </main>
  );
}

async function Account() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) redirect("/login"); // proxy.ts already guards this; defense in depth
  const { data: profile } = await supabase
    .from("profiles")
    .select("dominant_hand")
    .eq("user_id", auth.claims.sub)
    .single();
  // First sign-in: the dominant hand is required before anything else (US-A2).
  if (!profile?.dominant_hand) redirect("/profile");

  return (
    <div className="flex flex-col items-center gap-3">
      <p>{strings.home.greeting(String(auth.claims.email ?? ""))}</p>
      <p>{strings.home.dominantHand(strings.hands[profile.dominant_hand])}</p>
      <Link href="/profile" className="flex min-h-12 items-center underline">
        {strings.home.changeHand}
      </Link>
      <SignOutButton />
    </div>
  );
}
