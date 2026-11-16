"use client";

import { useEffect, useState } from "react";
import { createHandWorker } from "@/lib/cv/create-hand-worker";
import { MEDIAPIPE_ASSETS, PIPELINE_VERSION } from "@/lib/cv/pipeline-version";
import type { WorkerEnv, WorkerRequest, WorkerResponse } from "@/lib/cv/worker-protocol";

type Status =
  | { kind: "loading" }
  | { kind: "ready"; loadMs: number; env: WorkerEnv }
  | { kind: "error"; message: string };

export default function MediaPipeSmokeTestPage() {
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  useEffect(() => {
    const worker = createHandWorker();

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "ready") {
        setStatus({ kind: "ready", loadMs: msg.loadMs, env: msg.env });
      } else if (msg.type === "error") {
        setStatus({ kind: "error", message: `[${msg.stage}] ${msg.message}` });
      }
    };
    // Script load/parse failures never reach onmessage.
    worker.onerror = (event) => {
      setStatus({ kind: "error", message: event.message || "Falha ao carregar o worker" });
    };

    // Absolute URLs: resolution inside the worker must not depend on its own location.
    const init: WorkerRequest = {
      type: "init",
      wasmBaseUrl: new URL(MEDIAPIPE_ASSETS.wasmBasePath, window.location.origin).href,
      modelUrl: new URL(MEDIAPIPE_ASSETS.modelPath, window.location.origin).href,
      numHands: 2,
    };
    worker.postMessage(init);

    // Strict Mode mounts twice in dev: terminating here avoids two live workers.
    return () => worker.terminate();
  }, []);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6 font-mono text-sm">
      <h1 className="text-lg font-bold">Teste do MediaPipe no Web Worker</h1>
      <p>Pipeline: {PIPELINE_VERSION}</p>
      {status.kind === "loading" && <p>⏳ Carregando modelo no worker…</p>}
      {status.kind === "ready" && (
        <div className="space-y-1">
          <p>✅ Modelo carregado em {Math.round(status.loadMs)} ms</p>
          <p>importScripts disponível: {status.env.hasImportScripts ? "sim" : "não"}</p>
          <p className="break-all">Navegador: {status.env.userAgent}</p>
        </div>
      )}
      {status.kind === "error" && <p className="break-all">❌ Erro: {status.message}</p>}
    </main>
  );
}
