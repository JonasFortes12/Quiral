import { Suspense } from "react";
import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { SignOutButton } from "./sign-out-button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-6">
      <h1 className="text-3xl font-semibold">{strings.home.title}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">{strings.home.intro}</p>
      {/* Reads the session cookie: must stream inside Suspense with cacheComponents. */}
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

const linkClass = "flex min-h-12 items-center rounded border px-4";

async function Account() {
  const { supabase, email, role, dominantHand } = await getSessionProfile();
  const { data: practices } = await supabase.from("practices").select("slug, title").order("title");

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{strings.home.practicesTitle}</h2>
      <ul className="flex flex-col gap-2">
        {(practices ?? []).map((p) => (
          <li key={p.slug}>
            <Link href={`/practices/${p.slug}`} className={linkClass}>
              {p.title}
            </Link>
          </li>
        ))}
      </ul>

      {(role === "preceptor" || role === "admin") && (
        <Link href="/preceptor" className={linkClass}>
          {strings.home.preceptorLink}
        </Link>
      )}
      {role === "admin" && (
        <Link href="/admin" className={linkClass}>
          {strings.home.adminLink}
        </Link>
      )}

      <div className="flex flex-col gap-1 text-sm text-zinc-600 dark:text-zinc-400">
        <p>{strings.home.greeting(email)}</p>
        <p>{strings.home.dominantHand(strings.hands[dominantHand])}</p>
      </div>
      <div className="flex gap-3">
        <Link href="/profile" className="flex min-h-12 items-center underline">
          {strings.home.changeHand}
        </Link>
        <SignOutButton />
      </div>
    </div>
  );
}
