import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { StudentAnalysis } from "./student-analysis";

export default function AnalyzePage({ params }: PageProps<"/practices/[slug]/analyze">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5 pt-0">
      <Suspense fallback={<p role="status" className="text-ink-muted">{strings.home.loading}</p>}>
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
    .eq("status", "published") // RLS also returns own drafts and used archived practices
    .maybeSingle();
  if (!practice) notFound();

  return (
    <>
      {/* Top bar (DESIGN.md): 56 px, chevron + destination name. */}
      <nav aria-label={strings.common.criteria} className="flex h-14 items-center">
        <Link href={`/practices/${slug}`} className="-ml-2 flex min-h-12 items-center gap-1 rounded-lg px-2 font-semibold text-drape">
          <Icon name="chevronLeft" />
          {strings.common.criteria}
        </Link>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{strings.student.title}</h1>
        <p className="text-ink-muted">{practice.title}</p>
      </header>
      <StudentAnalysis practiceId={practice.id} dominantHand={dominantHand} />
    </>
  );
}
