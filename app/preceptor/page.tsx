import { Suspense } from "react";
import Link from "next/link";
import { PIPELINE_VERSION } from "@/lib/cv/pipeline-version";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { PreceptorRecorder } from "./preceptor-recorder";

export default function PreceptorPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5">
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{strings.preceptor.title}</h1>
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Preceptor />
      </Suspense>
      <Link href="/" className="flex min-h-12 items-center justify-center text-drape underline">
        {strings.common.back}
      </Link>
    </main>
  );
}

async function Preceptor() {
  const { supabase, userId, role, dominantHand } = await getSessionProfile();
  // UX gate only: RLS on expert_recordings is what actually enforces the role.
  if (role !== "preceptor" && role !== "admin") return <p>{strings.common.noAccess}</p>;

  // shortcut: M1 has a single practice; add a practice picker when there are more.
  const { data: practice } = await supabase
    .from("practices")
    .select("id, title")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!practice) return null;
  const { count } = await supabase
    .from("expert_recordings")
    .select("id", { count: "exact", head: true })
    .eq("practice_id", practice.id)
    .eq("expert_id", userId)
    .eq("pipeline_version", PIPELINE_VERSION);

  return (
    <>
      <p>{strings.preceptor.intro(practice.title)}</p>
      <PreceptorRecorder practiceId={practice.id} dominantHand={dominantHand} initialCount={count ?? 0} />
    </>
  );
}
