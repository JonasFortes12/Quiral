import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from "@mediapipe/tasks-vision";
import type {
  MediaPipeHandedness,
  RawHand,
  WorkerRequest,
  WorkerResponse,
} from "./worker-protocol";

// Minimal typing of the worker scope. `/// <reference lib="webworker" />` would clash
// with the "dom" lib the rest of the project compiles against.
type WorkerScope = {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};
const scope = self as unknown as WorkerScope;

let landmarker: HandLandmarker | null = null;
let lastTimestampMs = Number.NEGATIVE_INFINITY;

scope.onmessage = (event) => {
  const msg = event.data;
  switch (msg.type) {
    case "init":
      void handleInit(msg);
      break;
    case "frame":
      handleFrame(msg);
      break;
    case "dispose":
      landmarker?.close();
      landmarker = null;
      break;
  }
};

async function handleInit(msg: Extract<WorkerRequest, { type: "init" }>): Promise<void> {
  const startedAt = performance.now();
  try {
    landmarker?.close();
    // useModule=false → classic WASM loader via importScripts. Turbopack boots workers
    // from a classic entrypoint, so importScripts exists; `env` reports it to confirm.
    const fileset = await FilesetResolver.forVisionTasks(msg.wasmBaseUrl, false);
    landmarker = await HandLandmarker.createFromOptions(fileset, {
      // CPU first: GPU inside a worker depends on OffscreenCanvas/WebGL support per browser.
      baseOptions: { modelAssetPath: msg.modelUrl, delegate: "CPU" },
      runningMode: "VIDEO",
      numHands: msg.numHands,
    });
    lastTimestampMs = Number.NEGATIVE_INFINITY;
    scope.postMessage({
      type: "ready",
      loadMs: performance.now() - startedAt,
      env: { hasImportScripts: "importScripts" in self, userAgent: navigator.userAgent },
    });
  } catch (err) {
    scope.postMessage({ type: "error", stage: "init", message: errorMessage(err) });
  }
}

function handleFrame(msg: Extract<WorkerRequest, { type: "frame" }>): void {
  const { bitmap, frameIndex, timestampMs } = msg;
  try {
    if (!landmarker) throw new Error("HandLandmarker not initialized");
    // VIDEO mode tracks hands across frames and rejects non-increasing timestamps.
    // Checking here gives a clearer error than the one coming from WASM.
    if (timestampMs <= lastTimestampMs) {
      throw new Error(`Non-increasing timestamp: ${timestampMs} <= ${lastTimestampMs}`);
    }
    const startedAt = performance.now();
    const result = landmarker.detectForVideo(bitmap, timestampMs);
    lastTimestampMs = timestampMs;
    scope.postMessage({
      type: "frameResult",
      frameIndex,
      timestampMs,
      inferenceMs: performance.now() - startedAt,
      hands: toRawHands(result),
    });
  } catch (err) {
    scope.postMessage({ type: "error", stage: "frame", frameIndex, message: errorMessage(err) });
  } finally {
    // The bitmap was transferred to this worker: free its memory now, not at GC time.
    bitmap.close();
  }
}

function toRawHands(result: HandLandmarkerResult): RawHand[] {
  const hands: RawHand[] = [];
  result.landmarks.forEach((img, i) => {
    const world = result.worldLandmarks[i];
    const top = result.handedness[i]?.[0];
    if (!world || !top || !isHandedness(top.categoryName)) return;
    hands.push({
      handedness: top.categoryName,
      handednessScore: top.score,
      // Copy only what we use: drops `visibility` and keeps messages small.
      img: img.map(({ x, y }) => ({ x, y })),
      world: world.map(({ x, y, z }) => ({ x, y, z })),
    });
  });
  return hands;
}

function isHandedness(value: string): value is MediaPipeHandedness {
  return value === "Left" || value === "Right";
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
