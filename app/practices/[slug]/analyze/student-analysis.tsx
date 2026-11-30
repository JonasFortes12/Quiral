"use client";

import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QualityGate } from "@/components/quality-gate";
import { VideoAnalyzer } from "@/components/video-analyzer";
import type { AnalysisComputation } from "@/lib/cv/compute-analysis";
import type { BodySide } from "@/lib/cv/types";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";
import { Icon } from "@/components/icons";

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

  // Next keeps this route's state when it navigates away (<Activity>, cacheComponents). Reset the
  // attempt when hidden, or after a successful submit the page comes back stuck on "submitting".
  useLayoutEffect(
    () => () => {
      setAnalysis(null);
      setSubmitting(false);
      setFailed(false);
    },
    [],
  );

  async function submit(computed: AnalysisComputation) {
    if (submitting) return; // a second tap must not create a second analysis row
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
    <div className="flex flex-1 flex-col gap-4">
      <VideoAnalyzer
        dominantHand={dominantHand}
        onAnalyzed={onAnalyzed}
        onVideoChange={() => {
          setAnalysis(null);
          setFailed(false);
        }}
        retake={!!analysis && !analysis.quality.evaluable}
        busy={submitting}
      >
      {analysis && !analysis.quality.evaluable && <QualityGate quality={analysis.quality} />}
      {submitting && <p role="status">{t.submitting}</p>}
      {failed && analysis && (
        <div role="alert" className="flex flex-col gap-2 rounded-2xl bg-brick-tint p-4">
          <p className="flex items-start gap-2">
            <Icon name="error" className="mt-0.5 text-brick" />
            {t.submitError}
          </p>
          <button
            type="button"
            onClick={() => submit(analysis)}
            disabled={submitting}
            className="h-[52px] rounded-xl border border-line-strong bg-surface font-semibold text-drape disabled:bg-page disabled:text-ink-muted"
          >
            {t.retry}
          </button>
        </div>
      )}
      </VideoAnalyzer>
    </div>
  );
}
