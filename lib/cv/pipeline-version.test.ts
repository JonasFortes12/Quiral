import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MEDIAPIPE_TASKS_VISION_VERSION } from "./pipeline-version";

describe("pipeline-version", () => {
  it("matches the installed @mediapipe/tasks-vision version", () => {
    const pkg = JSON.parse(
      readFileSync("node_modules/@mediapipe/tasks-vision/package.json", "utf8"),
    ) as { version: string };
    expect(MEDIAPIPE_TASKS_VISION_VERSION).toBe(pkg.version);
  });
});
