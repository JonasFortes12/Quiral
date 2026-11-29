import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { ResultCard } from "@/components/result-card";
import { RetryButton } from "@/components/retry-button";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";

const t = strings.results;

export const metadata: Metadata = { title: `${t.title} · Quiral` };

/** A reference with fewer repetitions than this is preliminary (FR-45; one preceptor per practice). */
const PRELIMINARY_MIN_N = 8;

export default function ResultsPage({ params }: PageProps<"/analyses/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5 pt-0">
      {/* Top bar (DESIGN.md): 56 px, back control = chevron + destination name. */}
      <nav aria-label={strings.common.back} className="flex h-14 items-center">
        <Link href="/" className="-ml-2 flex min-h-12 items-center gap-1 rounded-lg px-2 font-semibold text-drape">
          <Icon name="chevronLeft" />
          {strings.common.home}
        </Link>
      </nav>
      <Suspense fallback={<LoadingSkeleton />}>
        <Results params={params} />
      </Suspense>
    </main>
  );
}

/** Static placeholder cards (no animation) with a live-region label while the three queries run. */
function LoadingSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <p className="text-ink-muted">{strings.home.loading}</p>
      {[0, 1].map((i) => (
        <div key={i} aria-hidden="true" className="flex h-56 flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="h-5 w-2/3 rounded-md bg-page" />
          <div className="h-8 w-1/3 rounded-md bg-page" />
          <div className="mt-auto h-3 rounded-lg bg-page" />
        </div>
      ))}
    </div>
  );
}

function LoadFailed() {
  return (
    <>
      <Notice kind="error" role="alert">
        {t.loadError}
      </Notice>
      <RetryButton />
    </>
  );
}

async function Results({ params }: Pick<PageProps<"/analyses/[id]">, "params">) {
  const { id } = await params;
  const { supabase } = await getSessionProfile();
  // RLS: a student only ever reads their own analysis and results.
  const { data: analysis, error: analysisError } = await supabase
    .from("analyses")
    .select("pipeline_version, practices(slug, title, status, author_name)")
    .eq("id", id)
    .maybeSingle();
  if (analysisError) return <LoadFailed />;
  if (!analysis) {
    return (
      <Notice kind="info">{t.notFound}</Notice>
    );
  }

  const { data: results, error: resultsError } = await supabase
    .from("analysis_results")
    .select(
      "value, status, z, criteria(id, metric, hand, label, explanation, unit, position, feedback_low, feedback_high, tip_low, tip_high, texts_reviewed)",
    )
    .eq("analysis_id", id);
  if (resultsError) return <LoadFailed />;
  const rows = (results ?? [])
    .flatMap((r) => (r.criteria ? [{ ...r, criterion: r.criteria }] : []))
    .sort((a, b) => a.criterion.position - b.criterion.position);

  const { data: references, error: referenceError } = await supabase
    .from("reference_values")
    .select("criterion_id, n, p10, p90")
    .eq("pipeline_version", analysis.pipeline_version)
    .in("criterion_id", rows.map((r) => r.criterion.id));
  // A failed reference fetch is not "no reference": say so, and keep the student's own values visible.
  const referenceOf = new Map((references ?? []).map((r) => [r.criterion_id, r]));
  const repetitions = Math.max(0, ...(references ?? []).map((r) => r.n));
  const preliminary = referenceOf.size > 0 && repetitions < PRELIMINARY_MIN_N;
  const practice = analysis.practices;
  // At most 3 deviations first, largest |z| first (FR-44); everything else keeps `position` order.
  const outOfBand = rows.filter((r) => r.status === "low" || r.status === "high");
  const priorities = [...outOfBand]
    .sort((a, b) => Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0))
    .slice(0, 3);
  const others = rows.filter((r) => !priorities.includes(r));
  const summary = outOfBand.length > 0 ? t.summaryAdjust : referenceOf.size > 0 ? t.summaryWithin : null;
  const card = ({ value, status, criterion: c }: (typeof rows)[number]) => {
    const ref = referenceOf.get(c.id);
    return (
      <ResultCard
        key={c.id}
        label={c.label}
        hand={c.hand}
        metric={c.metric}
        unit={c.unit}
        explanation={c.explanation}
        value={value}
        status={status}
        band={ref ? { p10: ref.p10, p90: ref.p90 } : null}
        feedback={status === "low" ? c.feedback_low : status === "high" ? c.feedback_high : null}
        tip={status === "low" ? c.tip_low : status === "high" ? c.tip_high : null}
        provisional={!c.texts_reviewed}
      />
    );
  };

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{t.title}</h1>
        {practice && <p className="text-ink-muted">{practice.title}</p>}
        {practice && referenceOf.size > 0 && (
          <p className="text-sm text-ink-muted">
            {t.referenceBy(practice.author_name ?? strings.manage.noAuthor, repetitions)}
          </p>
        )}
      </header>
      {preliminary ? (
        <Notice kind="caution">{t.preliminaryWithDisclaimer}</Notice>
      ) : (
        <Notice kind="info">{t.disclaimer}</Notice>
      )}
      {referenceError && (
        <>
          <Notice kind="error" role="alert">
            {t.referenceError}
          </Notice>
          <RetryButton />
        </>
      )}
      {!referenceError && rows.length > 0 && referenceOf.size === 0 && (
        <Notice kind="caution">{t.noReference}</Notice>
      )}
      {rows.length === 0 && <Notice kind="info">{t.empty}</Notice>}
      {rows.length > 0 && (
        <>
          {summary && <p>{summary}</p>}
          <details className="rounded-xl border border-line bg-surface px-3.5 text-sm">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-drape">
              {t.howToRead}
            </summary>
            <p className="pb-3">{t.howToReadBody}</p>
          </details>
        </>
      )}

      {priorities.length > 0 && (
        <section className="mt-4 flex flex-col gap-3">
          <h2 className="text-[21px]/[1.25] font-bold">{t.priorities}</h2>
          {priorities.map(card)}
        </section>
      )}
      {others.length > 0 && (
        <section className="mt-4 flex flex-col gap-3">
          <h2 className="text-[21px]/[1.25] font-bold">{priorities.length > 0 ? t.others : t.all}</h2>
          {others.map(card)}
        </section>
      )}

      {/* Archived practices keep their old results but take no new analyses. */}
      {practice?.status === "published" && (
        <>
          {/* Reserves the sticky bar's height plus 48 px so the last card never hides behind it. */}
          <div aria-hidden="true" className="h-[calc(84px+48px+env(safe-area-inset-bottom))] -mt-4" />
          <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface">
            <div className="mx-auto max-w-md px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">
              <Link
                href={`/practices/${practice.slug}/analyze`}
                className="flex h-[52px] items-center justify-center rounded-xl bg-drape px-5 font-semibold text-surface active:bg-drape-strong"
              >
                {t.newAnalysis}
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}
