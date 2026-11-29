import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";

const t = strings.criteria;

/** Criteria screen (FR-11, FR-12): generated from `criteria`, the same rows that produce the feedback. */
export default function CriteriaPage({ params }: PageProps<"/practices/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-6">
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Criteria params={params} />
      </Suspense>
    </main>
  );
}

async function Criteria({ params }: Pick<PageProps<"/practices/[slug]">, "params">) {
  const { slug } = await params;
  const { supabase } = await getSessionProfile();
  const { data: practice } = await supabase
    .from("practices")
    .select("id, title, instructions")
    .eq("slug", slug)
    .eq("status", "published") // RLS also returns own drafts and used archived practices
    .maybeSingle();
  if (!practice) notFound();
  const { data: criteria } = await supabase
    .from("criteria")
    .select("id, label, explanation, texts_reviewed")
    .eq("practice_id", practice.id)
    .order("position");

  return (
    <>
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{practice.title}</h1>
      <p>{t.intro}</p>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">{t.capture}</h2>
        <p>{practice.instructions}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t.evaluated}</h2>
        {(criteria ?? []).map((c) => (
          <article key={c.id} className="rounded-2xl border border-line bg-surface p-4">
            <h3 className="font-semibold">{c.label}</h3>
            <p>{c.explanation}</p>
            {!c.texts_reviewed && <p className="mt-1 text-sm text-ink-muted">{t.draft}</p>}
          </article>
        ))}
      </section>

      <Link
        href={`/practices/${slug}/analyze`}
        className="flex min-h-12 items-center justify-center rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong"
      >
        {t.start}
      </Link>
      <Link href="/" className="flex min-h-12 items-center justify-center text-drape underline">
        {strings.common.back}
      </Link>
    </>
  );
}
