import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { SignOutButton } from "./sign-out-button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 p-5 pt-10 pb-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{strings.home.title}</h1>
        <p className="text-ink-muted">{strings.home.intro}</p>
      </header>
      {/* Reads the session cookie: must stream inside Suspense with cacheComponents. */}
      <Suspense fallback={<p role="status" className="text-ink-muted">{strings.home.loading}</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

/** One bordered card with hairline-divided rows (DESIGN.md: one level, no nested cards). */
function Rows({ children }: { children: React.ReactNode }) {
  return <ul className="overflow-hidden rounded-2xl border border-line bg-surface">{children}</ul>;
}

function Row({
  href,
  bold,
  detail,
  children,
}: {
  href: string;
  bold?: boolean;
  detail?: string;
  children: React.ReactNode;
}) {
  return (
    <li className="border-t border-line first:border-t-0">
      <Link
        href={href}
        className={`flex min-h-16 items-center justify-between gap-3 px-4 py-3 focus-visible:-outline-offset-3 ${
          bold ? "text-lg/[1.3] font-semibold" : ""
        }`}
      >
        <span className="flex flex-col">
          <span>{children}</span>
          {detail && <span className="text-sm font-normal text-ink-muted">{detail}</span>}
        </span>
        <Icon name="chevronRight" className="text-line-strong" />
      </Link>
    </li>
  );
}

async function Account() {
  const { supabase, email, role, dominantHand } = await getSessionProfile();
  // RLS also returns own drafts (preceptors) and used archived practices: the catalog is published only.
  const { data: practices } = await supabase
    .from("practices")
    .select("slug, title, author_name")
    .eq("status", "published")
    .order("title");

  return (
    <div className="flex flex-1 flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-[21px]/[1.25] font-bold">{strings.home.practicesTitle}</h2>
        {practices?.length ? (
          <Rows>
            {practices.map((p) => (
              <Row
                key={p.slug}
                href={`/practices/${p.slug}`}
                bold
                detail={strings.home.practiceAuthor(p.author_name ?? strings.manage.noAuthor)}
              >
                {p.title}
              </Row>
            ))}
          </Rows>
        ) : (
          <p className="text-ink-muted">{strings.home.practicesEmpty}</p>
        )}
      </section>

      {(role === "preceptor" || role === "admin") && (
        <section className="flex flex-col gap-3">
          <h2 className="text-[21px]/[1.25] font-bold">{strings.home.preceptorsTitle}</h2>
          <Rows>
            <Row href="/preceptor">{strings.home.preceptorLink}</Row>
            {role === "admin" && <Row href="/admin">{strings.home.adminLink}</Row>}
          </Rows>
        </section>
      )}

      <section className="mt-auto flex flex-col gap-2">
        <div className="flex flex-col text-sm text-ink-muted">
          <p>{strings.home.greeting(email)}</p>
          <p>{strings.home.dominantHand(strings.hands[dominantHand])}</p>
        </div>
        <div className="flex gap-6">
          <Link href="/profile" className="flex min-h-12 items-center font-semibold text-drape underline underline-offset-[3px]">
            {strings.home.changeHand}
          </Link>
          <SignOutButton />
        </div>
      </section>
    </div>
  );
}
