export type SampleTime = {
  index: number;
  timeS: number; // where to seek the <video>
  timestampMs: number; // integer, strictly increasing: what MediaPipe VIDEO mode receives
};

/** Uniform samples at `fps`, starting at 0 and strictly before `durationS`. */
export function sampleTimes(durationS: number, fps: number): SampleTime[] {
  if (!(durationS > 0) || !(fps > 0)) return [];
  const count = Math.ceil(durationS * fps);
  const samples: SampleTime[] = [];
  for (let i = 0; i < count; i++) {
    // i / fps (not a running sum of 1/fps) so floating-point error does not accumulate.
    const timeS = i / fps;
    samples.push({ index: i, timeS, timestampMs: Math.round(timeS * 1000) });
  }
  return samples;
}
