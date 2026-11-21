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
};

export async function analyzeVideo(opts: AnalyzeOptions): Promise<VideoAnalysisResult> {
  const { video, durationS, fps, signal, onProgress } = opts;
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
      frames.push(await client.detect(sample.index, sample.timestampMs, bitmap));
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
