import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { StudentAnalysis } from "./student-analysis";

export default function AnalyzePage({ params }: PageProps<"/practices/[slug]/analyze">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-6">
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Analyze params={params} />
      </Suspense>
    </main>
  );
}

async function Analyze({ params }: Pick<PageProps<"/practices/[slug]/analyze">, "params">) {
  const { slug } = await params;
  const { supabase, dominantHand } = await getSessionProfile();
  const { data: practice } = await supabase
    .from("practices")
    .select("id, title")
    .eq("slug", slug)
    .maybeSingle();
  if (!practice) notFound();

  return (
    <>
      <h1 className="text-2xl font-semibold">{strings.student.title(practice.title)}</h1>
      <StudentAnalysis practiceId={practice.id} dominantHand={dominantHand} />
      <Link href={`/practices/${slug}`} className="flex min-h-12 items-center justify-center underline">
        {strings.common.back}
      </Link>
    </>
  );
}
