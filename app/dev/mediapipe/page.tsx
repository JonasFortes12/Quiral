"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { analyzeVideo, type VideoAnalysisResult } from "@/lib/cv/analyze-video";
import { loadVideoFile, type LoadedVideo } from "@/lib/cv/video-frames";
import { computeAnalysis } from "@/lib/cv/compute-analysis";
import { strings } from "@/lib/strings";
import { ANALYSIS_FPS, PIPELINE_VERSION } from "@/lib/cv/pipeline-version";
import type { BodySide, Hand } from "@/lib/cv/types";

type State =
  | { kind: "idle" }
  | { kind: "loaded"; video: LoadedVideo }
  | { kind: "running"; video: LoadedVideo; done: number; total: number }
  | { kind: "done"; video: LoadedVideo; result: VideoAnalysisResult }
  | { kind: "cancelled"; video: LoadedVideo }
  | { kind: "error"; message: string };

export default function MediaPipeVideoTestPage() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dominantHand, setDominantHand] = useState<BodySide>("right");
  const [mirrored, setMirrored] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const loadedRef = useRef<LoadedVideo | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      loadedRef.current?.release();
    },
    [],
  );

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const video = videoRef.current;
    if (!file || !video) return;
    loadedRef.current?.release();
    loadedRef.current = null;
    try {
      const loaded = await loadVideoFile(video, file);
      loadedRef.current = loaded;
      setState({ kind: "loaded", video: loaded });
    } catch (err) {
      setState({ kind: "error", message: errorMessage(err) });
    }
  }

  async function handleAnalyze() {
    const video = videoRef.current;
    const loaded = loadedRef.current;
    if (!video || !loaded) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ kind: "running", video: loaded, done: 0, total: 0 });
    try {
      const result = await analyzeVideo({
        video,
        durationS: loaded.durationS,
        fps: ANALYSIS_FPS,
        signal: controller.signal,
        onProgress: ({ done, total }) => setState({ kind: "running", video: loaded, done, total }),
      });
      setState({ kind: "done", video: loaded, result });
    } catch (err) {
      setState(
        controller.signal.aborted
          ? { kind: "cancelled", video: loaded }
          : { kind: "error", message: errorMessage(err) },
      );
    } finally {
      abortRef.current = null;
    }
  }

  const running = state.kind === "running";
  const canAnalyze = state.kind === "loaded" || state.kind === "done" || state.kind === "cancelled";

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6 font-mono text-sm">
      <h1 className="text-lg font-bold">Teste de análise de vídeo (MediaPipe no worker)</h1>
      <p>
        Pipeline: {PIPELINE_VERSION} · {ANALYSIS_FPS} fps
      </p>

      <input type="file" accept="video/*" onChange={handleFile} disabled={running} />

      <div className="flex gap-4">
        <label>
          Mão dominante{" "}
          <select
            className="border"
            value={dominantHand}
            onChange={(e) => setDominantHand(e.target.value as BodySide)}
          >
            <option value="right">direita</option>
            <option value="left">esquerda</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={mirrored} onChange={(e) => setMirrored(e.target.checked)} />{" "}
          Vídeo espelhado
        </label>
      </div>

      {/* Must stay in the DOM: some browsers do not decode frames of detached videos. */}
      <video ref={videoRef} className="max-h-64 w-full bg-black" muted playsInline />

      {"video" in state && (
        <p>
          {state.video.fileName} · {state.video.durationS.toFixed(1)} s · {state.video.width}×
          {state.video.height}
        </p>
      )}

      <div className="flex gap-2">
        <button
          className="rounded border px-3 py-2 disabled:opacity-40"
          onClick={handleAnalyze}
          disabled={!canAnalyze}
        >
          Analisar
        </button>
        <button
          className="rounded border px-3 py-2 disabled:opacity-40"
          onClick={() => abortRef.current?.abort()}
          disabled={!running}
        >
          Cancelar
        </button>
      </div>

      {state.kind === "running" && (
        <p>
          ⏳ {state.total === 0 ? "Carregando modelo…" : `Frame ${state.done} de ${state.total}`}
        </p>
      )}
      {state.kind === "cancelled" && <p>⏹️ Análise cancelada.</p>}
      {state.kind === "error" && <p className="break-all">❌ Erro: {state.message}</p>}
      {state.kind === "done" && (
        <Summary
          result={state.result}
          durationS={state.video.durationS}
          dominantHand={dominantHand}
          mirrored={mirrored}
        />
      )}
    </main>
  );
}

function Summary({
  result,
  durationS,
  dominantHand,
  mirrored,
}: {
  result: VideoAnalysisResult;
  durationS: number;
  dominantHand: BodySide;
  mirrored: boolean;
}) {
  const total = result.frames.length;
  let anyHand = 0;
  let twoHands = 0;
  let left = 0;
  let right = 0;
  let inferenceSum = 0;
  for (const frame of result.frames) {
    if (frame.hands.length >= 1) anyHand++;
    if (frame.hands.length >= 2) twoHands++;
    for (const hand of frame.hands) {
      if (hand.handedness === "Left") left++;
      else right++;
    }
    inferenceSum += frame.inferenceMs;
  }
  const pct = (n: number) => (total ? `${((100 * n) / total).toFixed(0)}%` : "–");
  // Pure and cheap: re-runs when the dominant hand or mirroring changes, no re-analysis.
  const analysis = computeAnalysis(result.frames, {
    dominantHand,
    mirrored,
    fps: result.fps,
    durationMs: durationS * 1000,
  });
  const { quality } = analysis;
  const thumbIndex = (hand: Hand) => {
    const v = analysis.summaries[`thumb_index_dist:${hand}`];
    return `${v === null ? "–" : v.toFixed(2)} (${analysis.series[`thumb_index_dist:${hand}`].length} amostras)`;
  };
  const orientation = (hand: Hand) => {
    const v = analysis.summaries[`hand_orientation:${hand}`];
    return `${v === null ? "–" : `${v.toFixed(0)}°`} (${analysis.series[`hand_orientation:${hand}`].length} amostras)`;
  };

  return (
    <div className="space-y-1">
      <p>✅ {total} frames analisados</p>
      <p>Modelo carregado em {Math.round(result.loadMs)} ms</p>
      <p>
        Análise: {(result.analysisMs / 1000).toFixed(1)} s (
        {(total / (result.analysisMs / 1000)).toFixed(1)} frames/s)
      </p>
      <p>Inferência média: {total ? (inferenceSum / total).toFixed(0) : "–"} ms/frame</p>
      <p>Captura (seek + bitmap): {total ? (result.grabMs / total).toFixed(0) : "–"} ms/frame</p>
      <p>
        Frames com ≥1 mão: {pct(anyHand)} · com 2 mãos: {pct(twoHands)}
      </p>
      <p>
        Rótulos MediaPipe: Left {left} · Right {right}
      </p>
      <p>Conflitos de rótulo: {quality.labelConflicts}</p>
      <p>
        Qualidade: {quality.evaluable ? "✅ avaliável" : "⚠️ não avaliável"} · detecção dominante{" "}
        {pct(quality.handDetectedRatio.dominant * total)} · não dominante{" "}
        {pct(quality.handDetectedRatio.non_dominant * total)}
      </p>
      {!quality.evaluable && (
        <div className="border p-2">
          <p>{strings.quality.notEvaluable}</p>
          <ul className="list-disc pl-5">
            {quality.issues.map((issue) => (
              <li key={issue}>
                [{issue}] {strings.quality.tips[issue]}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p>
        Distância polegar–indicador (mediana): dominante {thumbIndex("dominant")} · não dominante{" "}
        {thumbIndex("non_dominant")}
      </p>
      <p>
        Orientação da mão (mediana; 0° palma para baixo, 180° palma para cima): dominante{" "}
        {orientation("dominant")} · não dominante {orientation("non_dominant")}
      </p>
      <ol className="max-h-64 overflow-y-auto border p-2">
        {result.frames.map((f) => (
          <li key={f.frameIndex}>
            {(f.timestampMs / 1000).toFixed(2)} s ·{" "}
            {f.hands.length === 0
              ? "nenhuma mão"
              : f.hands.map((h) => `${h.handedness} ${h.handednessScore.toFixed(2)}`).join(", ")}
          </li>
        ))}
      </ol>
    </div>
  );
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
