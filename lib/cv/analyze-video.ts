import { HandWorkerClient, type WorkerFrameResult } from "./hand-worker-client";
import { sampleTimes } from "./sampling";
import { grabFrameAt } from "./video-frames";
import type { WorkerEnv } from "./worker-protocol";

export type AnalysisProgress = { done: number; total: number };

export type VideoAnalysisResult = {
  frames: WorkerFrameResult[];
  fps: number;
  loadMs: number; // worker + WASM + model
  analysisMs: number; // frame loop only
  env: WorkerEnv;
  grabMs: number; // seek + decode + createImageBitmap, summed over all frames
};

type AnalyzeOptions = {
  video: HTMLVideoElement;
  durationS: number;
  fps: number;
  signal: AbortSignal;
  onProgress: (progress: AnalysisProgress) => void;
  /** Each frame result as soon as the worker returns it (live view). */
  onFrame?: (frame: WorkerFrameResult) => void;
};

export async function analyzeVideo(opts: AnalyzeOptions): Promise<VideoAnalysisResult> {
  const { video, durationS, fps, signal, onProgress, onFrame } = opts;
  // Fresh worker per analysis: VIDEO-mode tracking state must not leak between videos.
  const client = new HandWorkerClient();
  // Terminating rejects the in-flight request at once, so cancel takes effect immediately.
  const onAbort = () => client.terminate();
  signal.addEventListener("abort", onAbort, { once: true });

  try {
    signal.throwIfAborted();
    const ready = await client.init();
    const samples = sampleTimes(durationS, fps);
    const frames: WorkerFrameResult[] = [];
    onProgress({ done: 0, total: samples.length });

    const startedAt = performance.now();
    let grabMs = 0;
    for (const sample of samples) {
      signal.throwIfAborted();
      const grabStartedAt = performance.now();
      const bitmap = await grabFrameAt(video, sample.timeS);
      grabMs += performance.now() - grabStartedAt;
      const frame = await client.detect(sample.index, sample.timestampMs, bitmap);
      frames.push(frame);
      try {
        onFrame?.(frame);
      } catch {
        // Display only: a live-view bug must never cost the analysis.
      }
      onProgress({ done: frames.length, total: samples.length });
    }

    return {
      frames,
      fps,
      loadMs: ready.loadMs,
      analysisMs: performance.now() - startedAt,
      env: ready.env,
      grabMs,
    };
  } finally {
    signal.removeEventListener("abort", onAbort);
    client.terminate();
  }
}
