import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PIPELINE_VERSION } from "@/lib/cv/pipeline-version";
import { formatValue } from "@/lib/format";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { PracticeForm } from "../../practice-form";
import { RecordingItem } from "./recording-item";
import { StatusActions } from "./status-actions";

const t = strings.manage;

/** One practice: status, edit, and its reference recordings (current pipeline version, or older ones). */
export default function PracticeManagePage({ params, searchParams }: PageProps<"/preceptor/practices/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5 pt-0">
      <nav aria-label={t.back} className="flex h-14 items-center">
        <Link href="/preceptor" className="-ml-2 flex min-h-12 items-center gap-1 rounded-lg px-2 font-semibold text-drape">
          <Icon name="chevronLeft" />
          {t.back}
        </Link>
      </nav>
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <PracticeManage params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PracticeManage({ params, searchParams }: PageProps<"/preceptor/practices/[id]">) {
  const { id } = await params;
  const older = (await searchParams).versoes === "anteriores";
  const { supabase, userId, role } = await getSessionProfile();
  if (role !== "preceptor" && role !== "admin") return <p>{strings.common.noAccess}</p>;

  const { data: practice } = await supabase
    .from("practices")
    .select("id, title, instructions, status, author_id, author_name")
    .eq("id", id)
    .maybeSingle();
  if (!practice) notFound();
  const isAuthor = practice.author_id === userId;
  // A preceptor can read another preceptor's published practice, but not manage it.
  if (!isAuthor && role !== "admin") return <p>{strings.common.noAccess}</p>;

  let recordingsQuery = supabase
    .from("expert_recordings")
    .select("id, note, created_at, pipeline_version, metrics")
    .eq("practice_id", id)
    .order("created_at", { ascending: false });
  recordingsQuery = older
    ? recordingsQuery.neq("pipeline_version", PIPELINE_VERSION)
    : recordingsQuery.eq("pipeline_version", PIPELINE_VERSION);
  const [{ data: recordings }, { count: total }, { data: criteria }] = await Promise.all([
    recordingsQuery,
    supabase.from("expert_recordings").select("id", { count: "exact", head: true }).eq("practice_id", id),
    supabase.from("criteria").select("metric, hand, label, unit").eq("practice_id", id).order("position"),
  ]);

  // Rendered on the server (UTC): pin UFC's time zone so dates match the preceptor's clock.
  const dateFormat = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Fortaleza",
  });
  const valuesOf = (metrics: unknown) =>
    (criteria ?? []).map((c) => {
      const v = (metrics as Record<string, number | null>)[`${c.metric}:${c.hand}`];
      return { label: c.label, value: typeof v === "number" ? formatValue(c.metric, v, c.unit) : "–" };
    });

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{practice.title}</h1>
        <p className="text-ink-muted">
          {t.status[practice.status]}
          {!isAuthor && ` · ${strings.home.practiceAuthor(practice.author_name ?? t.noAuthor)}`}
        </p>
        <p className="text-sm text-ink-muted">{t.statusHelp[practice.status]}</p>
      </header>
      <StatusActions id={practice.id} status={practice.status} hasRecordings={(total ?? 0) > 0} />

      <section className="mt-4 flex flex-col gap-3">
        <h2 className="text-[21px]/[1.25] font-bold">{older ? t.olderTitle : t.references}</h2>
        <p className="text-sm text-ink-muted">{older ? t.olderIntro : t.referencesIntro(PIPELINE_VERSION)}</p>
        {isAuthor && !older && (
          <Link
            href={`/preceptor/practices/${id}/record`}
            className="flex min-h-12 items-center justify-center rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong"
          >
            {t.record}
          </Link>
        )}
        {recordings?.length ? (
          <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
            {recordings.map((r) => (
              <RecordingItem
                key={r.id}
                id={r.id}
                note={r.note}
                date={older ? `${dateFormat.format(new Date(r.created_at))} · ${r.pipeline_version}` : dateFormat.format(new Date(r.created_at))}
                values={valuesOf(r.metrics)}
              />
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">{older ? t.olderEmpty : t.referencesEmpty}</p>
        )}
        <Link
          href={older ? `/preceptor/practices/${id}` : `/preceptor/practices/${id}?versoes=anteriores`}
          className="flex min-h-12 items-center font-semibold text-drape underline underline-offset-[3px]"
        >
          {older ? t.showCurrent : t.showOlder}
        </Link>
      </section>

      <section className="mt-4 flex flex-col gap-3">
        <h2 className="text-[21px]/[1.25] font-bold">{t.edit}</h2>
        <PracticeForm practice={practice} />
      </section>
    </>
  );
}
