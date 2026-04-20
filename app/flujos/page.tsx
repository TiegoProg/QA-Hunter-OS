"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import AppSidebar from "@/app/components/AppSidebar";
import type { Domain } from "@/lib/types";

type Frequency = "15m" | "30m" | "1h" | "6h" | "24h";
type FlowStatus = "up" | "down" | "unknown";
type RecordState = "idle" | "requesting" | "recording" | "processing" | "done" | "error";

interface Flow {
  id: string;
  name: string;
  url: string;
  description: string;
  frequency: Frequency;
  status: FlowStatus;
  lastCheck: string | null;
  lastError: string | null;
}

const FREQ_LABELS: Record<Frequency, string> = {
  "15m": "Cada 15 min",
  "30m": "Cada 30 min",
  "1h": "Cada hora",
  "6h": "Cada 6 horas",
  "24h": "Cada 24 horas",
};

async function extractFrames(blob: Blob): Promise<string[]> {
  const url = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.playsInline = true;

    video.onloadedmetadata = async () => {
      const duration = video.duration;
      const count = Math.min(Math.max(Math.floor(duration / 3), 3), 12);
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext("2d")!;
      const frames: string[] = [];

      for (let i = 0; i < count; i++) {
        video.currentTime = Math.min((duration / (count - 1)) * i, duration - 0.05);
        await new Promise<void>(res => { video.onseeked = () => res(); });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        frames.push(canvas.toDataURL("image/jpeg", 0.7).split(",")[1]);
      }

      URL.revokeObjectURL(url);
      resolve(frames);
    };

    video.load();
  });
}

function fmt(s: number) {
  return `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
}

function StatusPill({ status }: { status: FlowStatus }) {
  if (status === "up") return (
    <span className="inline-flex items-center gap-1.5 f-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />UP
    </span>
  );
  if (status === "down") return (
    <span className="inline-flex items-center gap-1.5 f-mono text-[10px] px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />DOWN
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1.5 f-mono text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-500 border border-zinc-700">
      <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />Pendiente
    </span>
  );
}

function FlowCard({ flow, onDelete }: { flow: Flow; onDelete: (id: string) => void }) {
  return (
    <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5 hover:border-zinc-700 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/30">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 pr-3">
          <div className="font-semibold text-zinc-100 text-sm truncate">{flow.name}</div>
          <div className="f-mono text-[11px] text-zinc-600 mt-0.5 truncate">{flow.url}</div>
        </div>
        <StatusPill status={flow.status} />
      </div>
      <p className="text-xs text-zinc-500 leading-relaxed mb-4 line-clamp-2">{flow.description}</p>
      <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
        <span className="f-mono text-[10px] text-zinc-500 flex items-center gap-1">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {FREQ_LABELS[flow.frequency]}
        </span>
        <button onClick={() => onDelete(flow.id)} className="p-1.5 rounded-md text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function NewFlowModal({ onClose, onSave, domains }: {
  onClose: () => void;
  onSave: (flow: Omit<Flow, "id" | "status" | "lastCheck" | "lastError">) => void;
  domains: Domain[];
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [selectedDomainId, setSelectedDomainId] = useState(domains[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("30m");

  // Recording
  const [recordState, setRecordState] = useState<RecordState>("idle");
  const [recordContext, setRecordContext] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [processLabel, setProcessLabel] = useState("");
  const [frameCount, setFrameCount] = useState(0);
  const [recordError, setRecordError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const url = domains.find(d => d.id === selectedDomainId)?.url ?? "";

  const stopStream = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
  }, []);

  useEffect(() => () => stopStream(), [stopStream]);

  async function startRecording() {
    setRecordError("");
    setRecordState("requesting");
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      recorderRef.current = recorder;
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      stream.getVideoTracks()[0].addEventListener("ended", () => handleStop());

      recorder.start(500);
      setRecordState("recording");
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
    } catch (err) {
      const n = err instanceof Error ? err.name : "";
      setRecordState(n === "NotAllowedError" || n === "AbortError" ? "idle" : "error");
      if (n !== "NotAllowedError" && n !== "AbortError") setRecordError("No se pudo iniciar la grabación.");
    }
  }

  async function handleStop() {
    stopStream();
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    setRecordState("processing");

    const chunks = [...chunksRef.current];
    recorder.onstop = async () => {
      try {
        const allChunks = [...chunks, ...chunksRef.current];
        const blob = new Blob(allChunks, { type: "video/webm" });

        setProcessLabel("Extrayendo frames del video...");
        const frames = await extractFrames(blob);
        setFrameCount(frames.length);

        setProcessLabel(`Analizando ${frames.length} frames con Claude Vision...`);
        const res = await fetch("/api/flujos/analyze-frames", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ frames, context: recordContext }),
        });

        if (!res.ok) throw new Error("API error");
        const data = await res.json() as { flowDescription: string; successCondition?: string };

        const full = data.successCondition
          ? `${data.flowDescription}\n\nCondición de éxito: ${data.successCondition}`
          : data.flowDescription;

        setDescription(full);
        setRecordState("done");
        setTimeout(() => setStep(3), 900);
      } catch {
        setRecordError("No se pudo analizar el video. Intenta de nuevo.");
        setRecordState("error");
      }
    };
    recorder.stop();
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !url || !description.trim()) return;
    onSave({ name: name.trim(), url, description: description.trim(), frequency });
    onClose();
  }

  const isRecordingActive = recordState === "recording" || recordState === "processing" || recordState === "requesting";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={isRecordingActive ? undefined : onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-700 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-5 border-b border-zinc-800">
          <div className="flex-1">
            <h3 className="f-brico font-semibold text-zinc-100 text-lg mb-3">Nuevo flujo</h3>
            {/* Step indicator */}
            <div className="flex items-center gap-0">
              {([
                { n: 1, label: "Contexto" },
                { n: 2, label: "Grabación" },
                { n: 3, label: "Configurar" },
              ] as const).map(({ n, label }, i) => (
                <div key={n} className="flex items-center">
                  {i > 0 && (
                    <div className={`w-8 h-px mx-1 transition-colors ${step > i ? "bg-blue-500" : "bg-zinc-700"}`} />
                  )}
                  <div className="flex items-center gap-1.5">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center f-mono text-[10px] font-bold transition-all ${
                      step === n
                        ? "bg-blue-500 text-black"
                        : step > n
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : "bg-zinc-800 text-zinc-600 border border-zinc-700"
                    }`}>
                      {step > n
                        ? <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        : n
                      }
                    </div>
                    <span className={`f-mono text-[10px] transition-colors ${step === n ? "text-blue-400" : step > n ? "text-emerald-400" : "text-zinc-600"}`}>
                      {label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isRecordingActive}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed self-start"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ── Step 1: Contexto ── */}
        {step === 1 && (
          <div className="px-6 py-6 space-y-4">
            <div>
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">
                ¿Qué flujo vas a grabar?
              </label>
              <textarea
                value={recordContext}
                onChange={e => setRecordContext(e.target.value)}
                rows={4}
                autoFocus
                placeholder="Ej: Es el formulario de agendamiento de una empresa de aseo. El usuario debe completar sus datos de contacto, elegir una fecha disponible y confirmar. El flujo termina cuando aparece una pantalla de confirmación con número de reserva."
                className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none resize-none transition-colors"
              />
              <p className="f-mono text-[10px] text-zinc-600 mt-1.5">
                Este contexto guía a Claude Vision al analizar el video. A más detalle, mejor resultado.
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium transition-colors">
                Cancelar
              </button>
              <button
                onClick={() => setStep(2)}
                disabled={!recordContext.trim()}
                className="flex-1 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold text-sm transition-colors"
              >
                Continuar →
              </button>
            </div>
          </div>
        )}

        {/* ── Step 2: Grabación ── */}
        {step === 2 && (
          <div className="px-6 pb-6">
            {recordState === "idle" && (
              <div className="py-8 text-center">
                <div className="w-16 h-16 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center mx-auto mb-5">
                  <svg className="w-8 h-8 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                </div>
                <p className="f-brico font-semibold text-zinc-100 mb-1.5">Listo para grabar</p>
                <p className="text-xs text-zinc-500 mb-1 max-w-xs mx-auto leading-relaxed">
                  El browser pedirá permiso para compartir pantalla.
                </p>
                <p className="text-xs text-zinc-600 mb-7 max-w-xs mx-auto">
                  Ejecuta el flujo normalmente y detén la grabación cuando termines.
                </p>
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium transition-colors"
                  >
                    ← Atrás
                  </button>
                  <button
                    onClick={startRecording}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-500 hover:bg-red-400 text-white text-sm font-semibold transition-all hover:-translate-y-0.5"
                  >
                    <span className="w-2 h-2 rounded-full bg-current" />
                    Iniciar grabación
                  </button>
                </div>
              </div>
            )}

            {recordState === "requesting" && (
              <div className="py-12 text-center">
                <svg className="w-8 h-8 animate-spin text-blue-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <p className="f-mono text-sm text-zinc-400">Esperando permiso de pantalla...</p>
              </div>
            )}

            {recordState === "recording" && (
              <div className="py-8 text-center">
                <div className="relative w-20 h-20 mx-auto mb-5">
                  <div className="absolute inset-0 rounded-full bg-red-500/10 animate-ping" />
                  <div className="relative w-20 h-20 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center">
                    <span className="w-4 h-4 rounded-full bg-red-500" />
                  </div>
                </div>
                <p className="f-brico text-3xl font-bold text-red-400 mb-1 tabular-nums">{fmt(seconds)}</p>
                <p className="f-mono text-xs text-zinc-500 mb-6">Grabando pantalla · Ejecuta tu flujo ahora</p>
                <button
                  onClick={handleStop}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-700 hover:bg-zinc-600 text-zinc-200 text-sm font-semibold transition-colors"
                >
                  <span className="w-3 h-3 rounded-sm bg-zinc-200" />
                  Detener grabación
                </button>
              </div>
            )}

            {recordState === "processing" && (
              <div className="py-12 text-center">
                <svg className="w-8 h-8 animate-spin text-blue-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <p className="f-mono text-sm text-zinc-300 mb-1">{processLabel}</p>
                <p className="f-mono text-xs text-zinc-600">Esto puede tardar unos segundos</p>
              </div>
            )}

            {recordState === "done" && (
              <div className="py-10 text-center">
                <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-7 h-7 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="f-brico font-semibold text-zinc-100 mb-1">¡Flujo aprendido!</p>
                <p className="f-mono text-xs text-zinc-500">{frameCount} frames analizados · Pasando a configuración...</p>
              </div>
            )}

            {recordState === "error" && (
              <div className="py-8 text-center">
                <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-6 h-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <p className="text-sm text-zinc-300 mb-1.5">Error en la grabación</p>
                <p className="f-mono text-xs text-zinc-500 mb-5">{recordError}</p>
                <button onClick={() => setRecordState("idle")} className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm transition-colors">
                  Intentar de nuevo
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Step 3: Configurar ── */}
        {step === 3 && (
          <form onSubmit={handleSave} className="px-6 py-6 space-y-4">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <svg className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span className="f-mono text-[11px] text-emerald-400">
                Flujo generado desde {frameCount} frames · Revisa y edita si es necesario
              </span>
            </div>
            <div>
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Nombre del flujo</label>
              <input
                type="text" value={name} onChange={e => setName(e.target.value)}
                placeholder="Ej: Formulario de agendamiento" autoFocus
                className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition-colors f-mono"
              />
            </div>
            <div>
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Sitio</label>
              {domains.length === 0 ? (
                <div className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg px-3 py-2.5 f-mono text-sm text-zinc-600">
                  Sin dominios —{" "}<a href="/dashboard" className="text-blue-400 hover:underline">agrégalo en Mi Panel</a>
                </div>
              ) : (
                <select
                  value={selectedDomainId} onChange={e => setSelectedDomainId(e.target.value)}
                  className="w-full f-mono text-sm bg-zinc-800 border border-zinc-700 hover:border-zinc-600 text-zinc-300 rounded-lg px-3 py-2.5 outline-none focus:border-blue-500/50 transition-colors cursor-pointer"
                >
                  {domains.map(d => <option key={d.id} value={d.id}>{d.siteName} — {d.url}</option>)}
                </select>
              )}
            </div>
            <div>
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Descripción del flujo</label>
              <textarea
                value={description} onChange={e => setDescription(e.target.value)} rows={5}
                placeholder="La IA generará esto automáticamente tras la grabación."
                className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none resize-none transition-colors"
              />
              <p className="f-mono text-[10px] text-zinc-600 mt-1.5">Puedes editar para añadir detalles o corregir el flujo generado.</p>
            </div>
            <div>
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Frecuencia de chequeo</label>
              <select
                value={frequency} onChange={e => setFrequency(e.target.value as Frequency)}
                className="w-full f-mono text-sm bg-zinc-800 border border-zinc-700 hover:border-zinc-600 text-zinc-300 rounded-lg px-3 py-2.5 outline-none focus:border-blue-500/50 transition-colors cursor-pointer"
              >
                {(Object.entries(FREQ_LABELS) as [Frequency, string][]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium transition-colors">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!name.trim() || !url || !description.trim() || domains.length === 0}
                className="flex-1 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold text-sm transition-colors"
              >
                Crear flujo
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function FlujosPage() {
  const [flows, setFlows] = useState<Flow[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [domains, setDomains] = useState<Domain[]>([]);

  useEffect(() => {
    fetch("/api/domains").then(r => r.json()).then(data => {
      if (Array.isArray(data)) setDomains(data);
    });
  }, []);

  function handleSave(data: Omit<Flow, "id" | "status" | "lastCheck" | "lastError">) {
    setFlows(prev => [...prev, { ...data, id: crypto.randomUUID(), status: "unknown", lastCheck: null, lastError: null }]);
  }

  function handleDelete(id: string) {
    setFlows(prev => prev.filter(f => f.id !== id));
  }

  return (
    <AppSidebar>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=JetBrains+Mono:wght@400;500&display=swap');
        .f-brico { font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
        .f-mono  { font-family: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace; }
      `}</style>

      {showModal && <NewFlowModal onClose={() => setShowModal(false)} onSave={handleSave} domains={domains} />}

      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex items-start justify-between mb-8">
          <div>
            <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Monitoreo</p>
            <h1 className="f-brico text-2xl font-bold text-white">Flujos de negocio</h1>
            <p className="text-sm text-zinc-500 mt-1.5 max-w-md leading-relaxed">
              Monitorea tus flujos críticos en tiempo real. Detecta cuando un formulario, checkout o CTA deja de funcionar antes de que pierdas ingresos.
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-black text-sm font-semibold transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-500/20 flex-shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nuevo flujo
          </button>
        </div>

        {flows.length > 0 && (
          <div className="rounded-xl overflow-hidden border border-zinc-800/80 mb-8" style={{ background: "rgba(39,39,42,0.5)" }}>
            <div className="grid grid-cols-3 gap-px">
              {[
                { label: "Flujos activos", value: flows.length, color: "text-white" },
                { label: "UP", value: flows.filter(f => f.status === "up").length, color: "text-emerald-400" },
                { label: "DOWN", value: flows.filter(f => f.status === "down").length, color: flows.some(f => f.status === "down") ? "text-red-400" : "text-zinc-500" },
              ].map(s => (
                <div key={s.label} className="bg-zinc-950 px-5 py-4">
                  <div className={`f-brico text-2xl font-bold ${s.color}`}>{s.value}</div>
                  <div className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-1.5">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {flows.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 border-dashed p-16 text-center"
            style={{ background: "radial-gradient(ellipse at 50% 0%, rgba(59,130,246,0.04) 0%, transparent 70%)" }}>
            <div className="w-14 h-14 rounded-xl bg-zinc-800/60 border border-zinc-700 flex items-center justify-center mx-auto mb-5">
              <svg className="w-7 h-7 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
            </div>
            <p className="f-brico text-base font-semibold text-zinc-200 mb-1.5">Sin flujos configurados</p>
            <p className="text-xs text-zinc-600 mb-2 max-w-xs mx-auto leading-relaxed">
              Define los flujos críticos de tu negocio y el agente los ejecutará automáticamente para detectar fallos.
            </p>
            <p className="f-mono text-[11px] text-zinc-700 mb-7">Formulario de contacto · Checkout · Login · Agendar servicio</p>
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-black text-sm font-semibold transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-500/20"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Agregar primer flujo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {flows.map(flow => <FlowCard key={flow.id} flow={flow} onDelete={handleDelete} />)}
          </div>
        )}
      </div>
    </AppSidebar>
  );
}
