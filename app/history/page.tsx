import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { RetryButton } from "@/components/retry-button";
import { Row, Rows } from "@/components/rows";
import { historySummary } from "@/lib/format";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";

const t = strings.history;

export const metadata: Metadata = { title: `${t.title} · Quiral` };

// shortcut: shows only the latest 50 analyses, add pagination when a student goes past that.
const HISTORY_LIMIT = 50;

/** Student history (FR-46, list part): own evaluated analyses, newest first. */
export default function HistoryPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5 pt-0">
      <nav aria-label={strings.common.back} className="flex h-14 items-center">
        <Link href="/" className="-ml-2 flex min-h-12 items-center gap-1 rounded-lg px-2 font-semibold text-drape">
          <Icon name="chevronLeft" />
          {strings.common.home}
        </Link>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{t.title}</h1>
        <p className="text-ink-muted">{t.intro}</p>
      </header>
      <Suspense fallback={<p role="status" className="text-ink-muted">{strings.home.loading}</p>}>
        <History />
      </Suspense>
    </main>
  );
}

async function History() {
  const { supabase } = await getSessionProfile();
  // RLS: a student only ever reads their own analyses and results.
  const { data: analyses, error } = await supabase
    .from("analyses")
    .select("id, created_at, practices(title), analysis_results(status)")
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);
  if (error) {
    return (
      <>
        <Notice kind="error" role="alert">
          {t.loadError}
        </Notice>
        <RetryButton />
      </>
    );
  }
  if (!analyses.length) return <Notice kind="info">{t.empty}</Notice>;

  // Rendered on the server (UTC): pin UFC's time zone so dates match the student's clock.
  const dateFormat = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Fortaleza",
  });

  return (
    <Rows>
      {analyses.map((a) => (
        <Row
          key={a.id}
          href={`/analyses/${a.id}`}
          bold
          detail={`${dateFormat.format(new Date(a.created_at))} · ${historySummary(a.analysis_results.map((r) => r.status))}`}
        >
          {a.practices?.title}
        </Row>
      ))}
    </Rows>
  );
}
