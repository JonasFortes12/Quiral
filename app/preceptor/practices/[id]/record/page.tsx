import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PIPELINE_VERSION } from "@/lib/cv/pipeline-version";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { PreceptorRecorder } from "./preceptor-recorder";

export default function RecordPage({ params }: PageProps<"/preceptor/practices/[id]/record">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5 pt-0">
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Record params={params} />
      </Suspense>
    </main>
  );
}

async function Record({ params }: Pick<PageProps<"/preceptor/practices/[id]/record">, "params">) {
  const { id } = await params;
  const { supabase, userId, dominantHand } = await getSessionProfile();
  const { data: practice } = await supabase
    .from("practices")
    .select("id, title, author_id")
    .eq("id", id)
    .maybeSingle();
  if (!practice) notFound();
  // UX gate only: RLS lets only the practice author insert its recordings.
  if (practice.author_id !== userId) return <p>{strings.common.noAccess}</p>;

  const { count } = await supabase
    .from("expert_recordings")
    .select("id", { count: "exact", head: true })
    .eq("practice_id", id)
    .eq("pipeline_version", PIPELINE_VERSION);

  return (
    <>
      <nav aria-label={practice.title} className="flex h-14 items-center">
        <Link
          href={`/preceptor/practices/${id}`}
          className="-ml-2 flex min-h-12 items-center gap-1 rounded-lg px-2 font-semibold text-drape"
        >
          <Icon name="chevronLeft" />
          {practice.title}
        </Link>
      </nav>
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{strings.preceptor.title}</h1>
      <p>{strings.preceptor.intro}</p>
      <PreceptorRecorder practiceId={practice.id} dominantHand={dominantHand} initialCount={count ?? 0} />
    </>
  );
}
