import { createHandWorker } from "./create-hand-worker";
import { MEDIAPIPE_ASSETS } from "./pipeline-version";
import type { WorkerEnv, WorkerRequest, WorkerResponse } from "./worker-protocol";

export type WorkerFrameResult = Extract<WorkerResponse, { type: "frameResult" }>;
export type ReadyInfo = { loadMs: number; env: WorkerEnv };

type Pending =
  | { kind: "init"; resolve: (info: ReadyInfo) => void; reject: (err: Error) => void }
  | {
      kind: "frame";
      frameIndex: number;
      resolve: (result: WorkerFrameResult) => void;
      reject: (err: Error) => void;
    };

/**
 * Strict one-request-at-a-time wrapper around the hand worker. A single in-flight
 * slot is what provides backpressure: frame N+1 cannot be sent before N returns.
 */
export class HandWorkerClient {
  private readonly worker: Worker;
  private pending: Pending | null = null;
  private terminated = false;

  constructor() {
    this.worker = createHandWorker();
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.handleMessage(event.data);
    // Script load/parse failures and uncaught worker errors never reach onmessage.
    this.worker.onerror = (event) => this.failPending(new Error(event.message || "Worker error"));
  }

  init(numHands = 2): Promise<ReadyInfo> {
    this.assertIdle();
    return new Promise((resolve, reject) => {
      this.pending = { kind: "init", resolve, reject };
      const msg: WorkerRequest = {
        type: "init",
        wasmBaseUrl: absoluteUrl(MEDIAPIPE_ASSETS.wasmBasePath),
        modelUrl: absoluteUrl(MEDIAPIPE_ASSETS.modelPath),
        numHands,
      };
      this.worker.postMessage(msg);
    });
  }

  detect(frameIndex: number, timestampMs: number, bitmap: ImageBitmap): Promise<WorkerFrameResult> {
    try {
      this.assertIdle();
    } catch (err) {
      bitmap.close(); // we still own it: nobody else will free it
      throw err;
    }
    return new Promise((resolve, reject) => {
      this.pending = { kind: "frame", frameIndex, resolve, reject };
      const msg: WorkerRequest = { type: "frame", frameIndex, timestampMs, bitmap };
      // Transfer list: zero-copy hand-off; the bitmap is detached on this side afterwards.
      this.worker.postMessage(msg, [bitmap]);
    });
  }

  terminate(): void {
    if (this.terminated) return;
    this.terminated = true;
    this.worker.terminate();
    this.failPending(new Error("Worker terminated"));
  }

  private assertIdle(): void {
    if (this.terminated) throw new Error("Worker terminated");
    if (this.pending) throw new Error("A worker request is already in flight");
  }

  private handleMessage(msg: WorkerResponse): void {
    const pending = this.pending;
    if (!pending) return;
    if (msg.type === "error") {
      this.pending = null;
      pending.reject(new Error(`[${msg.stage}] ${msg.message}`));
    } else if (msg.type === "ready" && pending.kind === "init") {
      this.pending = null;
      pending.resolve({ loadMs: msg.loadMs, env: msg.env });
    } else if (
      msg.type === "frameResult" &&
      pending.kind === "frame" &&
      msg.frameIndex === pending.frameIndex
    ) {
      this.pending = null;
      pending.resolve(msg);
    } else {
      // Protocol bug: surface it instead of leaving the caller waiting forever.
      this.failPending(new Error(`Unexpected worker message: ${msg.type}`));
    }
  }

  private failPending(err: Error): void {
    const pending = this.pending;
    this.pending = null;
    pending?.reject(err);
  }
}

// Absolute URLs: resolution inside the worker must not depend on its own location.
function absoluteUrl(path: string): string {
  return new URL(path, window.location.origin).href;
}
