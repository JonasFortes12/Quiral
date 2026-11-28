import { Suspense } from "react";
import Link from "next/link";
import { PIPELINE_VERSION } from "@/lib/cv/pipeline-version";
import { formatValue } from "@/lib/format";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { RecomputeButton } from "./recompute-button";

const t = strings.admin;

/** Admin: recompute the preceptor reference for the current pipeline version (FR-72, US-G2). */
export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-6">
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{t.title}</h1>
      <p>{t.intro(PIPELINE_VERSION)}</p>
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <Admin />
      </Suspense>
      <Link href="/" className="flex min-h-12 items-center justify-center text-drape underline">
        {strings.common.back}
      </Link>
    </main>
  );
}

async function Admin() {
  const { supabase, role } = await getSessionProfile();
  // UX gate only: recompute_reference checks the admin role itself.
  if (role !== "admin") return <p>{strings.common.noAccess}</p>;

  // shortcut: M1 has a single practice; add a practice picker when there are more.
  const { data: practice } = await supabase
    .from("practices")
    .select("id, title")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!practice) return null;
  const { data: criteria } = await supabase
    .from("criteria")
    .select("id, metric, label, unit, reference_values(n, n_experts, mean, sd, p10, p90)")
    .eq("practice_id", practice.id)
    .eq("reference_values.pipeline_version", PIPELINE_VERSION)
    .order("position");
  const rows = (criteria ?? []).map((c) => ({ ...c, ref: c.reference_values[0] }));
  const fmt = (metric: (typeof rows)[number]["metric"], v: number | null | undefined, unit: string) =>
    v === null || v === undefined ? "–" : formatValue(metric, v, unit);

  return (
    <>
      <h2 className="text-xl font-semibold">{practice.title}</h2>
      {rows.every((r) => !r.ref) && <p>{t.empty}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2 pr-2">{t.columns.criterion}</th>
              <th className="pr-2">{t.columns.n}</th>
              <th className="pr-2">{t.columns.experts}</th>
              <th className="pr-2">{t.columns.mean}</th>
              <th className="pr-2">{t.columns.sd}</th>
              <th>{t.columns.band}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, metric, label, unit, ref }) => (
              <tr key={id} className="border-b">
                <td className="py-2 pr-2">{label}</td>
                <td className="pr-2">{ref?.n ?? "–"}</td>
                <td className="pr-2">{ref?.n_experts ?? "–"}</td>
                <td className="pr-2">{fmt(metric, ref?.mean, unit)}</td>
                <td className="pr-2">{fmt(metric, ref?.sd, unit)}</td>
                <td>{ref ? `${fmt(metric, ref.p10, unit)} – ${fmt(metric, ref.p90, unit)}` : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <RecomputeButton practiceId={practice.id} pipelineVersion={PIPELINE_VERSION} />
    </>
  );
}
