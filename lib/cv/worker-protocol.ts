export type Point2D = { x: number; y: number };
export type Point3D = { x: number; y: number; z: number };

/** MediaPipe's label: the subject's hand, inverted if the image is mirrored. */
export type MediaPipeHandedness = "Left" | "Right";

/** Raw per-hand output. Mapping to dominant/non-dominant happens on the main thread. */
export type RawHand = {
  handedness: MediaPipeHandedness;
  handednessScore: number;
  img: Point2D[]; // 21 points, normalized 0–1 (overlay)
  world: Point3D[]; // 21 points, meters (metrics)
};

export type WorkerEnv = {
  hasImportScripts: boolean;
  userAgent: string;
};

export type WorkerRequest =
  | { type: "init"; wasmBaseUrl: string; modelUrl: string; numHands: number }
  | { type: "frame"; frameIndex: number; timestampMs: number; bitmap: ImageBitmap }
  | { type: "dispose" };

export type WorkerResponse =
  | { type: "ready"; loadMs: number; env: WorkerEnv }
  | {
      type: "frameResult";
      frameIndex: number;
      timestampMs: number;
      inferenceMs: number;
      hands: RawHand[];
    }
  | { type: "error"; stage: "init" | "frame"; message: string; frameIndex?: number };
