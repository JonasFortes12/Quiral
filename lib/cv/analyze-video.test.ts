import { describe, expect, it, vi } from "vitest";

vi.mock("./hand-worker-client", () => ({
  HandWorkerClient: class {
    init = async () => ({ loadMs: 0, env: { hasImportScripts: true, userAgent: "test" } });
    detect = async (frameIndex: number, timestampMs: number) => ({
      type: "frameResult",
      frameIndex,
      timestampMs,
      inferenceMs: 0,
      hands: [],
    });
    terminate = () => {};
  },
}));
vi.mock("./video-frames", () => ({ grabFrameAt: async () => ({}) }));

const { analyzeVideo } = await import("./analyze-video");

describe("analyzeVideo", () => {
  it("still returns every frame when the live-view callback throws", async () => {
    const result = await analyzeVideo({
      video: {} as HTMLVideoElement,
      durationS: 1,
      fps: 4,
      signal: new AbortController().signal,
      onProgress: () => {},
      onFrame: () => {
        throw new Error("canvas exploded");
      },
    });
    expect(result.frames.length).toBeGreaterThan(0);
  });
});
