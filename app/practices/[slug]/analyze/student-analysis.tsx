"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QualityGate } from "@/components/quality-gate";
import { VideoAnalyzer } from "@/components/video-analyzer";
import type { AnalysisComputation } from "@/lib/cv/compute-analysis";
import type { BodySide } from "@/lib/cv/types";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";

const t = strings.student;

/** Student flow: analyze on device → quality gate → submit_analysis → results (FR-36, FR-40). */
export function StudentAnalysis({
  practiceId,
  dominantHand,
}: {
  practiceId: string;
  dominantHand: BodySide;
}) {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<AnalysisComputation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(computed: AnalysisComputation) {
    setSubmitting(true);
    setFailed(false);
    // Only metrics leave the device: never the video (FR-37). Classification runs server-side.
    const { data, error } = await createClient().rpc("submit_analysis", {
      payload: {
        practiceId,
        pipelineVersion: computed.pipelineVersion,
        quality: computed.quality,
        summaries: computed.summaries,
        series: computed.series,
      },
    });
    const analysisId = data?.[0]?.analysis_id;
    if (error || !analysisId) {
      setSubmitting(false);
      setFailed(true);
      return;
    }
    router.push(`/analyses/${analysisId}`);
  }

  function onAnalyzed(computed: AnalysisComputation) {
    setAnalysis(computed);
    if (computed.quality.evaluable) void submit(computed);
  }

  return (
    <div className="flex flex-col gap-4">
      <VideoAnalyzer dominantHand={dominantHand} onAnalyzed={onAnalyzed} />
      {analysis && !analysis.quality.evaluable && <QualityGate quality={analysis.quality} />}
      {submitting && <p role="status">{t.submitting}</p>}
      {failed && analysis && (
        <div role="alert" className="flex flex-col gap-2 rounded border border-red-600 p-3">
          <p>⚠️ {t.submitError}</p>
          <button type="button" onClick={() => submit(analysis)} className="min-h-12 rounded border">
            {t.retry}
          </button>
        </div>
      )}
    </div>
  );
}
