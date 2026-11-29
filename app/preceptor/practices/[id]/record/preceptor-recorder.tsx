"use client";

import { useState } from "react";
import { QualityGate } from "@/components/quality-gate";
import { VideoAnalyzer } from "@/components/video-analyzer";
import type { AnalysisComputation } from "@/lib/cv/compute-analysis";
import type { BodySide } from "@/lib/cv/types";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";

const t = strings.preceptor;

type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Preceptor mode (FR-70): the same analyzer and pipeline as students. The preceptor saves
 * each evaluable repetition explicitly, so a badly performed one can be discarded.
 */
export function PreceptorRecorder({
  practiceId,
  dominantHand,
  initialCount,
}: {
  practiceId: string;
  dominantHand: BodySide;
  initialCount: number;
}) {
  const [analysis, setAnalysis] = useState<AnalysisComputation | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [count, setCount] = useState(initialCount);
  // Kept across repetitions: consecutive takes often share the same setup.
  const [note, setNote] = useState("");

  async function handleSave() {
    if (!analysis) return;
    setSave("saving");
    // expert_id defaults to the caller; RLS allows preceptors/admins only, DB rejects
    // non-evaluable recordings.
    const { error } = await createClient().from("expert_recordings").insert({
      practice_id: practiceId,
      pipeline_version: analysis.pipelineVersion,
      metrics: analysis.summaries,
      quality: analysis.quality,
      note: note.trim(),
    });
    if (error) {
      setSave("error");
      return;
    }
    setSave("saved");
    setCount((n) => n + 1);
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <p>{t.count(count)}</p>
      <VideoAnalyzer
        dominantHand={dominantHand}
        onAnalyzed={(computed) => {
          setAnalysis(computed);
          setSave("idle");
        }}
        onVideoChange={() => {
          setAnalysis(null);
          setSave("idle");
        }}
        retake={!!analysis && !analysis.quality.evaluable}
      >
      {analysis && !analysis.quality.evaluable && <QualityGate quality={analysis.quality} />}
      {analysis?.quality.evaluable && save !== "saved" && (
        <label className="flex flex-col gap-1">
          <span className="font-semibold">{t.noteLabel}</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            required
            maxLength={200}
            rows={2}
            aria-describedby="note-hint"
            className="rounded-xl border border-line-strong bg-surface px-3 py-2"
          />
          <span id="note-hint" className="text-sm text-ink-muted">{t.noteHint}</span>
        </label>
      )}
      {analysis?.quality.evaluable && save !== "saved" && (
        <button
          type="button"
          onClick={handleSave}
          disabled={save === "saving" || !note.trim()}
          className="min-h-12 rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong disabled:bg-page disabled:text-ink-muted"
        >
          {save === "saving" ? t.saving : t.save}
        </button>
      )}
      {save === "saved" && <p role="status" className="flex items-center gap-2 text-sm font-semibold text-drape">
          <Icon name="check" />
          {t.saved}
        </p>}
      {save === "error" && (
        <Notice kind="error" role="alert">{t.saveError}</Notice>
      )}
      </VideoAnalyzer>
    </div>
  );
}
