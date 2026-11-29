import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";

const t = strings.manage;

/** Preceptor home: own practices (admins see all, with the author) and "new practice". */
export default function PreceptorPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5">
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Practices />
      </Suspense>
      <Link href="/" className="flex min-h-12 items-center justify-center text-drape underline">
        {strings.common.back}
      </Link>
    </main>
  );
}

async function Practices() {
  const { supabase, userId, role, displayName } = await getSessionProfile();
  // UX gate only: RLS on practices and expert_recordings enforces ownership.
  if (role !== "preceptor" && role !== "admin") return <p>{strings.common.noAccess}</p>;

  let query = supabase
    .from("practices")
    .select("id, title, status, author_name")
    .order("created_at", { ascending: false });
  if (role !== "admin") query = query.eq("author_id", userId);
  const { data: practices } = await query;

  return (
    <>
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{role === "admin" ? t.allTitle : t.title}</h1>
      <p className="text-ink-muted">{t.intro}</p>
      {displayName ? (
        <Link
          href="/preceptor/practices/new"
          className="flex min-h-12 items-center justify-center rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong"
        >
          {t.create}
        </Link>
      ) : (
        <Notice kind="caution">
          {t.needName}{" "}
          <Link href="/profile" className="font-semibold text-drape underline">
            {t.needNameLink}
          </Link>
        </Notice>
      )}
      {practices?.length ? (
        <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
          {practices.map((p) => (
            <li key={p.id} className="border-t border-line first:border-t-0">
              <Link
                href={`/preceptor/practices/${p.id}`}
                className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 focus-visible:-outline-offset-3"
              >
                <span className="flex flex-col">
                  <span className="font-semibold">{p.title}</span>
                  <span className="text-sm text-ink-muted">
                    {t.status[p.status]}
                    {role === "admin" && ` · ${strings.home.practiceAuthor(p.author_name ?? t.noAuthor)}`}
                  </span>
                </span>
                <Icon name="chevronRight" className="text-line-strong" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted">{t.empty}</p>
      )}
    </>
  );
}
