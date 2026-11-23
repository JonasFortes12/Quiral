"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { analyzeVideo } from "@/lib/cv/analyze-video";
import { computeAnalysis, type AnalysisComputation } from "@/lib/cv/compute-analysis";
import { ANALYSIS_FPS } from "@/lib/cv/pipeline-version";
import type { BodySide } from "@/lib/cv/types";
import { loadVideoFile, type LoadedVideo } from "@/lib/cv/video-frames";
import { strings } from "@/lib/strings";

const t = strings.analyzer;

type State =
  | { kind: "idle" }
  | { kind: "loaded" }
  | { kind: "running"; done: number; total: number }
  | { kind: "cancelled" }
  | { kind: "error" };

/**
 * Upload → on-device analysis → computeAnalysis. Shared by students and preceptors so both
 * always run the same pipeline (FR-70). The video stays on the device (FR-37).
 */
export function VideoAnalyzer({
  dominantHand,
  onAnalyzed,
}: {
  dominantHand: BodySide;
  onAnalyzed: (analysis: AnalysisComputation) => void;
}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const videoRef = useRef<HTMLVideoElement>(null);
  const loadedRef = useRef<LoadedVideo | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      loadedRef.current?.release();
    },
    [],
  );

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const video = videoRef.current;
    if (!file || !video) return;
    loadedRef.current?.release();
    loadedRef.current = null;
    try {
      loadedRef.current = await loadVideoFile(video, file);
      setState({ kind: "loaded" });
    } catch {
      setState({ kind: "error" });
    }
  }

  async function handleAnalyze() {
    const video = videoRef.current;
    const loaded = loadedRef.current;
    if (!video || !loaded) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ kind: "running", done: 0, total: 0 });
    try {
      const result = await analyzeVideo({
        video,
        durationS: loaded.durationS,
        fps: ANALYSIS_FPS,
        signal: controller.signal,
        onProgress: ({ done, total }) => setState({ kind: "running", done, total }),
      });
      setState({ kind: "loaded" });
      onAnalyzed(
        computeAnalysis(result.frames, {
          dominantHand,
          // shortcut: uploads from the rear camera (capture protocol) are not mirrored; add a
          // setting when in-app front-camera recording lands.
          mirrored: false,
          fps: result.fps,
          durationMs: loaded.durationS * 1000,
        }),
      );
    } catch {
      setState(controller.signal.aborted ? { kind: "cancelled" } : { kind: "error" });
    } finally {
      abortRef.current = null;
    }
  }

  const running = state.kind === "running";

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="video" className="font-medium">
        {t.pickVideo}
      </label>
      <input
        id="video"
        type="file"
        accept="video/*"
        onChange={handleFile}
        disabled={running}
        aria-describedby="video-hint"
        className="min-h-12"
      />
      <p id="video-hint" className="text-sm text-zinc-600 dark:text-zinc-400">
        {t.pickHint}
      </p>
      {/* Must stay in the DOM: some browsers do not decode frames of detached videos. */}
      <video ref={videoRef} className="max-h-64 w-full bg-black" muted playsInline />

      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={state.kind === "idle" || state.kind === "error" || running}
          className="min-h-12 flex-1 rounded bg-foreground text-background disabled:opacity-50"
        >
          {t.analyze}
        </button>
        {running && (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="min-h-12 flex-1 rounded border"
          >
            {t.cancel}
          </button>
        )}
      </div>

      <p role="status" aria-live="polite">
        {state.kind === "running" &&
          (state.total === 0 ? t.loadingModel : t.progress(state.done, state.total))}
        {state.kind === "cancelled" && t.cancelled}
      </p>
      {state.kind === "error" && (
        <p role="alert" className="rounded border border-red-600 p-3">
          ⚠️ {t.error}
        </p>
      )}
    </div>
  );
}
