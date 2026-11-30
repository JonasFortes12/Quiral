"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { analyzeVideo } from "@/lib/cv/analyze-video";
import { createHandAssigner } from "@/lib/cv/assign-hands";
import { computeAnalysis, type AnalysisComputation } from "@/lib/cv/compute-analysis";
import { contentRect, drawHands, liveReadings, type LiveReadings } from "@/lib/cv/overlay";
import { ANALYSIS_FPS } from "@/lib/cv/pipeline-version";
import type { BodySide } from "@/lib/cv/types";
import { loadVideoFile, type LoadedVideo } from "@/lib/cv/video-frames";
import { strings } from "@/lib/strings";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { LiveReadingsTable } from "@/components/live-readings";

const t = strings.analyzer;

// shortcut: uploads from the rear camera (capture protocol) are not mirrored; add a
// setting when in-app front-camera recording lands.
const MIRRORED = false;

/** Redraws the skeleton for the canvas's current CSS size (sharp at any DPR); clears it when there is nothing to draw. */
function paintOverlay(
  canvas: HTMLCanvasElement | null,
  video: HTMLVideoElement | null,
  readings: LiveReadings | null,
) {
  if (!canvas || !video) return;
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  // Setting the size also clears the canvas.
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx || !readings || !video.videoWidth || !width || !height) return;
  ctx.scale(dpr, dpr);
  drawHands(ctx, readings, contentRect(width, height, video.videoWidth, video.videoHeight), MIRRORED, {
    dominant: t.live.dominantShort,
    nonDominant: t.live.nonDominantShort,
  });
}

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
  onVideoChange,
  retake = false,
  busy = false,
  children,
}: {
  dominantHand: BodySide;
  onAnalyzed: (analysis: AnalysisComputation) => void;
  /** A new file was picked: parents drop the previous analysis (and its quality gate). */
  onVideoChange?: () => void;
  /** The last analysis failed the quality gate: the primary action becomes "choose another video". */
  retake?: boolean;
  /** The parent is saving the result: no new analysis or file change until it finishes. */
  busy?: boolean;
  /** Result and follow-up UI (quality gate, save errors): rendered above the sticky action bar. */
  children?: ReactNode;
}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const videoRef = useRef<HTMLVideoElement>(null);
  const loadedRef = useRef<LoadedVideo | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastReadingsRef = useRef<LiveReadings | null>(null);
  const [readings, setReadings] = useState<LiveReadings | null>(null);

  // Runs on unmount and when Next hides the route (<Activity>, cacheComponents): state survives
  // hiding, so drop the released video too, or returning shows a stale "loaded" analyzer.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      loadedRef.current?.release();
      loadedRef.current = null;
      lastReadingsRef.current = null;
      setReadings(null);
      setState({ kind: "idle" });
    },
    [],
  );

  // The stage changes size when the analysis starts and ends (and on rotation): redraw the last frame.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() =>
      paintOverlay(canvasRef.current, videoRef.current, lastReadingsRef.current),
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  function showReadings(next: LiveReadings | null) {
    lastReadingsRef.current = next;
    setReadings(next);
    paintOverlay(canvasRef.current, videoRef.current, next);
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Clear the input so picking the same file again (e.g. after an error) still fires `change`.
    event.target.value = "";
    const video = videoRef.current;
    if (!file || !video) return;
    loadedRef.current?.release();
    loadedRef.current = null;
    showReadings(null);
    onVideoChange?.();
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
    if (!video || !loaded || abortRef.current) return; // already running
    const controller = new AbortController();
    abortRef.current = controller;
    showReadings(null);
    setState({ kind: "running", done: 0, total: 0 });
    const assignOptions = { dominantHand, mirrored: MIRRORED };
    // Own assigner: the live view never feeds the pipeline, computeAnalysis re-assigns all frames.
    const assigner = createHandAssigner(assignOptions);
    try {
      const result = await analyzeVideo({
        video,
        durationS: loaded.durationS,
        fps: ANALYSIS_FPS,
        signal: controller.signal,
        onProgress: ({ done, total }) => setState({ kind: "running", done, total }),
        onFrame: (frame) => showReadings(liveReadings(assigner.push(frame), assignOptions)),
      });
      setState({ kind: "loaded" });
      onAnalyzed(
        computeAnalysis(result.frames, {
          dominantHand,
          mirrored: MIRRORED,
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

  const progress = state.kind === "running" ? state : null;
  const running = progress !== null;
  const hasVideo = state.kind === "loaded" || running || state.kind === "cancelled";
  const focusRing =
    "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-vicryl";

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Visually hidden native input: the labels below are the tap targets (peer = focus ring). */}
      <input
        id="video"
        type="file"
        accept="video/*"
        onChange={handleFile}
        disabled={running || busy}
        aria-describedby="video-hint"
        className="peer sr-only"
      />
      {/* Must stay mounted: some browsers do not decode frames of detached videos. */}
      <div
        ref={stageRef}
        aria-hidden={!hasVideo}
        className={
          !hasVideo
            ? "pointer-events-none absolute size-px opacity-0"
            : running
              ? // shortcut: fixed offset for top bar + header + readings + sticky bar; retune if those change.
                "relative h-[max(180px,calc(100dvh-32rem))]"
              : "relative"
        }
      >
        <video
          ref={videoRef}
          className={`block w-full rounded-2xl bg-black object-contain ${running ? "h-full" : "max-h-64"}`}
          muted
          playsInline
        />
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
      </div>

      {!hasVideo && (
        <label
          htmlFor="video"
          className={`flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong bg-surface p-5 text-center ${focusRing}`}
        >
          <Icon name="video" className="size-8 text-drape" />
          <span className="text-lg font-semibold text-drape">{t.pickCta}</span>
          <span id="video-hint" className="text-sm text-ink-muted">
            {t.pickHint}
          </span>
        </label>
      )}
      {hasVideo && !running && !busy && !retake && (
        <label
          htmlFor="video"
          className={`flex h-[52px] cursor-pointer items-center justify-center rounded-xl border border-line-strong bg-surface font-semibold text-drape ${focusRing}`}
        >
          {t.swap}
        </label>
      )}
      {running && <LiveReadingsTable readings={readings} />}
      {/* The only announcement while running: one stable phrase. Frame count, bar and readings are visual only. */}
      <p role="status" aria-live="polite" className={state.kind === "cancelled" ? undefined : "sr-only"}>
        {running && t.running}
        {state.kind === "cancelled" && t.cancelled}
      </p>
      {hasVideo && !running && (
        <p id="video-hint" className="flex items-start gap-2 text-sm text-ink-muted">
          <Icon name="phone" className="mt-px text-drape" />
          {t.privacy}
        </p>
      )}
      {state.kind === "error" && <Notice kind="error" role="alert">{t.error}</Notice>}
      {children}

      {/* Sticky action bar (DESIGN.md): bleeds to the column edges, pinned to the bottom of the screen. */}
      <div className="sticky bottom-0 mt-auto -mx-5 border-t border-line bg-surface px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        {state.kind === "idle" && <p className="pb-2 text-center text-sm text-ink-muted">{t.pickFirst}</p>}
        {progress && (
          <div aria-hidden="true" className="flex flex-col gap-2 pb-2">
            {/* Progress (DESIGN.md): 8 px bar, determinate once the frame total is known. */}
            <div className="h-2 overflow-hidden rounded-full bg-drape-tint">
              {progress.total === 0 ? (
                <div className="h-full w-2/5 rounded-full bg-drape motion-safe:animate-bar-slide" />
              ) : (
                <div
                  className="h-full rounded-full bg-drape transition-[width] duration-200 motion-reduce:transition-none"
                  style={{ width: `${Math.min(100, (progress.done / progress.total) * 100)}%` }}
                />
              )}
            </div>
            <p className="flex justify-between gap-2 text-sm tabular-nums">
              <span>{progress.total === 0 ? t.loadingModel : t.live.frame(progress.done, progress.total)}</span>
              <span className="flex items-center gap-1 text-ink-muted">
                <Icon name="phone" className="text-drape" />
                {t.live.onDevice}
              </span>
            </p>
          </div>
        )}
        {running ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="h-[52px] w-full rounded-xl border border-line-strong bg-surface font-semibold text-drape"
          >
            {t.cancel}
          </button>
        ) : retake ? (
          <label
            htmlFor="video"
            className={`flex h-[52px] cursor-pointer items-center justify-center rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong ${focusRing}`}
          >
            {t.retake}
          </label>
        ) : (
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={state.kind === "idle" || state.kind === "error" || busy}
            className="h-[52px] w-full rounded-xl border border-transparent bg-drape font-semibold text-surface active:bg-drape-strong disabled:border-line-strong disabled:bg-page disabled:text-ink-muted"
          >
            {t.analyze}
          </button>
        )}
      </div>
    </div>
  );
}
