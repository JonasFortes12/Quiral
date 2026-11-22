/**
 * Identifies everything that can change a measured value. Bump PIPELINE_VERSION on any
 * change to the model, the MediaPipe runtime, metrics, smoothing, events or thresholds,
 * then recompute the preceptor reference.
 */
export const PIPELINE_VERSION = "poc-0.3.0";

// Must match the exact version pinned in package.json.
export const MEDIAPIPE_TASKS_VISION_VERSION = "1.2.3";

export const HAND_MODEL = {
  variant: "float16",
  version: "1",
  sha256: "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
} as const;

// Self-hosted assets (never a CDN): see scripts/copy-mediapipe-wasm.mjs and public/models.
export const MEDIAPIPE_ASSETS = {
  wasmBasePath: "/mediapipe/wasm",
  modelPath: "/models/hand_landmarker.task",
} as const;

export const ANALYSIS_FPS = 12;

export const SMOOTHING_HALF_WINDOW_MS = 200;

/**
 * Quality gate (FR-36): an analysis is evaluated only if each hand is detected in at least
 * this fraction of the analyzed frames.
 */
export const MIN_DETECTED_RATIO = 0.7;
