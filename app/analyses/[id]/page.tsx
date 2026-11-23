import { Suspense } from "react";
import Link from "next/link";
import { formatValue } from "@/lib/format";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";

const t = strings.results;

/** A reference from this many distinct preceptors or fewer is preliminary (CLAUDE.md, FR-45). */
const PRELIMINARY_MAX_EXPERTS = 5;

export default function ResultsPage({ params }: PageProps<"/analyses/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-6">
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Results params={params} />
      </Suspense>
    </main>
  );
}

async function Results({ params }: Pick<PageProps<"/analyses/[id]">, "params">) {
  const { id } = await params;
  const { supabase } = await getSessionProfile();
  // RLS: a student only ever reads their own analysis and results.
  const { data: analysis } = await supabase
    .from("analyses")
    .select("pipeline_version, practices(slug, title)")
    .eq("id", id)
    .maybeSingle();
  if (!analysis) {
    return (
      <>
        <p>{t.notFound}</p>
        <Link href="/" className="flex min-h-12 items-center underline">
          {strings.common.back}
        </Link>
      </>
    );
  }

  const { data: results } = await supabase
    .from("analysis_results")
    .select(
      "value, status, criteria(id, metric, label, explanation, unit, position, feedback_low, feedback_high, tip_low, tip_high)",
    )
    .eq("analysis_id", id);
  const rows = (results ?? [])
    .flatMap((r) => (r.criteria ? [{ ...r, criterion: r.criteria }] : []))
    .sort((a, b) => a.criterion.position - b.criterion.position);

  const { data: references } = await supabase
    .from("reference_values")
    .select("criterion_id, n_experts, p10, p90")
    .eq("pipeline_version", analysis.pipeline_version)
    .in("criterion_id", rows.map((r) => r.criterion.id));
  const referenceOf = new Map((references ?? []).map((r) => [r.criterion_id, r]));
  const preliminary = (references ?? []).some((r) => r.n_experts <= PRELIMINARY_MAX_EXPERTS);
  const practice = analysis.practices;

  return (
    <>
      <h1 className="text-2xl font-semibold">
        {t.title}
        {practice && `: ${practice.title}`}
      </h1>
      <p className="rounded border p-3">ℹ️ {t.disclaimer}</p>
      {referenceOf.size === 0 && <p className="rounded border border-amber-600 p-3">⚠️ {t.noReference}</p>}
      {preliminary && <p className="rounded border border-amber-600 p-3">⚠️ {t.preliminary}</p>}

      {rows.map(({ value, status, criterion: c }) => {
        const ref = referenceOf.get(c.id);
        return (
          <article key={c.id} className="flex flex-col gap-2 rounded border p-3">
            <h2 className="text-lg font-semibold">{c.label}</h2>
            <p className="font-medium">{t.status[status ?? "none"]}</p>
            {value === null ? (
              <p>{t.noValue}</p>
            ) : (
              <p>
                {t.yourValue}: <strong>{formatValue(c.metric, value, c.unit)}</strong>
              </p>
            )}
            {ref && (
              <p>
                {`${t.band}: ${formatValue(c.metric, ref.p10, c.unit)} – ${formatValue(c.metric, ref.p90, c.unit)}`}
              </p>
            )}
            <p className="text-zinc-600 dark:text-zinc-400">{c.explanation}</p>
            {status === "low" && (
              <p>
                {c.feedback_low} {c.tip_low}
              </p>
            )}
            {status === "high" && (
              <p>
                {c.feedback_high} {c.tip_high}
              </p>
            )}
            {status === "within" && <p>{t.withinFeedback}</p>}
          </article>
        );
      })}

      {practice && (
        <Link
          href={`/practices/${practice.slug}/analyze`}
          className="flex min-h-12 items-center justify-center rounded bg-foreground text-background"
        >
          {t.newAnalysis}
        </Link>
      )}
      <Link href="/" className="flex min-h-12 items-center justify-center underline">
        {strings.common.back}
      </Link>
    </>
  );
}
