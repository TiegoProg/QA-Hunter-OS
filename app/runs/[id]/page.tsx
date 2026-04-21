"use client";

import { useState, useEffect, useRef, use } from "react";
import type { StreamEvent, QAReport, QARun } from "@/lib/types";
import AppSidebar from "@/app/components/AppSidebar";

const SEVERITY_CONFIG = {
  critical: { color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", dot: "bg-red-400", label: "Crítico" },
  high: { color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20", dot: "bg-orange-400", label: "Alto" },
  medium: { color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", dot: "bg-amber-400", label: "Medio" },
  low: { color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20", dot: "bg-blue-400", label: "Bajo" },
};

const CATEGORY_ICONS: Record<string, string> = {
  functional: "⚙️",
  performance: "⚡",
  visual: "🎨",
  technical: "🔧",
};

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [run, setRun] = useState<QARun | null>(null);
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [report, setReport] = useState<QAReport | null>(null);
  const [streamDone, setStreamDone] = useState(false);
  const [streamError, setStreamError] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  // Load run info
  useEffect(() => {
    fetch(`/api/runs/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) {
          setRun(data);
          if (data.status === "complete" && data.report) {
            setReport(data.report);
            setStreamDone(true);
            // Restore persisted agent log as synthetic stream events
            if (data.agentLog && Array.isArray(data.agentLog)) {
              const restored: StreamEvent[] = data.agentLog
                .map((entry: { type: string; content?: string; message?: string; tool?: string; description?: string; inputPreview?: string; result?: string; ok?: boolean; durationMs?: number; level?: string }) => {
                  if (entry.type === "thinking") return { type: "thinking", content: entry.content ?? "" } as StreamEvent;
                  if (entry.type === "tool_start") return { type: "tool_start", tool: entry.tool ?? "", description: entry.description ?? "", inputPreview: entry.inputPreview } as StreamEvent;
                  if (entry.type === "tool_result") return { type: "tool_result", tool: entry.tool ?? "", result: entry.result ?? "", ok: entry.ok ?? true, durationMs: entry.durationMs } as StreamEvent;
                  if (entry.type === "status") return { type: "status", message: entry.message ?? "" } as StreamEvent;
                  return null;
                })
                .filter(Boolean) as StreamEvent[];
              setEvents(restored);
            }
          }
        }
      })
      .catch(() => setStreamError("No se pudo cargar el análisis"));
  }, [id]);

  // Stream events
  useEffect(() => {
    if (streamDone) return;

    const controller = new AbortController();
    let buffer = "";

    async function startStream() {
      try {
        const response = await fetch(`/api/qa/stream?id=${id}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          setStreamError("Error de conexión con el agente");
          setStreamDone(true);
          return;
        }

        const reader = response.body!.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6)) as StreamEvent;
                setEvents((prev) => [...prev, event]);

                if (event.type === "complete") {
                  setReport(event.report);
                  setStreamDone(true);
                  setRun((prev) =>
                    prev ? { ...prev, status: "complete", report: event.report } : prev
                  );
                } else if (event.type === "error") {
                  setStreamError(event.message);
                  setStreamDone(true);
                }
              } catch { /* skip malformed */ }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setStreamError("Conexión interrumpida");
          setStreamDone(true);
        }
      }
    }

    startStream();
    return () => controller.abort();
  }, [id, streamDone]);

  // Auto-scroll log
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [events]);

  const isRunning = !streamDone && events.length > 0;
  const score = report?.summary.score;
  const scoreColor = !score ? "#71717a" : score >= 80 ? "#3b82f6" : score >= 60 ? "#f59e0b" : "#ef4444";
  const scoreTextClass = !score ? "text-zinc-500" : score >= 80 ? "text-blue-400" : score >= 60 ? "text-amber-400" : "text-red-400";
  const scoreGlowClass = !score ? "" : score >= 80 ? "score-glow-green" : score >= 60 ? "score-glow-yellow" : "score-glow-red";

  return (
    <AppSidebar>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=Instrument+Serif:ital@1&family=JetBrains+Mono:wght@400;500&display=swap');

        .f-brico { font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
        .f-serif  { font-family: 'Instrument Serif', Georgia, serif; }
        .f-mono   { font-family: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace; }

        .acc {
          background: linear-gradient(120deg, #60a5fa 10%, #a78bfa 90%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
      `}</style>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <a
            href="/dashboard"
            className="flex items-center gap-1.5 f-mono text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Volver al panel
          </a>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="f-brico text-xl font-bold text-white">
                {run?.siteName ?? "Cargando..."}
              </h1>
              {isRunning && (
                <div className="flex items-center gap-1.5 f-mono text-[10px] text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                  En vivo
                </div>
              )}
              {streamDone && report && (
                <StatusBadge status={report.summary.status} />
              )}
            </div>
            {run && (
              <p className="f-mono text-[11px] text-zinc-500 mt-0.5">{run.url}</p>
            )}
          </div>
        </div>

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Live Stream Log */}
          <div className="lg:col-span-2">
            <div className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-zinc-700" />
                  <div className="w-3 h-3 rounded-full bg-zinc-700" />
                  <div className="w-3 h-3 rounded-full bg-zinc-700" />
                </div>
                <span className="f-mono text-[11px] text-zinc-500 ml-2">Actividad del agente</span>
                {isRunning && (
                  <div className="ml-auto flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                    <span className="f-mono text-[11px] text-blue-400">En vivo</span>
                  </div>
                )}
              </div>

              <div
                ref={logRef}
                className="p-4 space-y-1 f-mono text-xs overflow-y-auto max-h-[480px] min-h-[200px]"
                style={{ background: "rgba(0,0,0,0.2)" }}
              >
                {events.length === 0 && !streamDone && (
                  <div className="text-zinc-600 animate-pulse">
                    Conectando con el agente...
                  </div>
                )}

                {events.map((event, i) => (
                  <LogLine key={i} event={event} done={streamDone} />
                ))}

                {streamDone && !streamError && (
                  <div className="text-blue-400 mt-2">
                    ✓ Análisis completado
                  </div>
                )}

                {streamError && (
                  <div className="text-red-400 mt-2">✗ {streamError}</div>
                )}
              </div>
            </div>

            {/* Passed checks (shown after completion) */}
            {report && report.passedChecks?.length > 0 && (
              <div className="mt-6">
                <div className="mb-3">
                  <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Resultados</p>
                  <h2 className="f-brico text-lg font-bold text-white">
                    Lo que está bien
                    <span className="f-mono text-sm font-normal text-zinc-500 ml-2">({report.passedChecks.length})</span>
                  </h2>
                </div>
                <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-4 space-y-2">
                  {report.passedChecks.map((check, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-sm text-emerald-300">
                      <span className="text-emerald-500 flex-shrink-0">✓</span>
                      {check}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Issues list (shown after completion) */}
            {report && report.issues.length > 0 && (
              <div className="mt-6 space-y-3">
                <div className="mb-5">
                  <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Resultados</p>
                  <h2 className="f-brico text-lg font-bold text-white">
                    Problemas encontrados
                    <span className="f-mono text-sm font-normal text-zinc-500 ml-2">({report.issues.length})</span>
                  </h2>
                </div>
                {report.issues.map((issue) => {
                  const cfg = SEVERITY_CONFIG[issue.severity];
                  return (
                    <div
                      key={issue.id}
                      className={`rounded-xl p-4 border ${cfg.bg} ${cfg.border}`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-base">{CATEGORY_ICONS[issue.category] ?? "•"}</span>
                          <span className="f-brico font-semibold text-zinc-100 text-sm">{issue.title}</span>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <span className={`f-mono text-[10px] px-1.5 py-0.5 rounded font-medium ${cfg.color} bg-black/20`}>
                            {cfg.label}
                          </span>
                          <span className="f-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-400">
                            {issue.category}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-zinc-400 mb-2 leading-relaxed">{issue.description}</p>
                      {issue.businessImpact && (
                        <div className="bg-black/20 rounded-lg px-3 py-2 mb-2 border border-white/5">
                          <span className="f-mono text-[10px] text-zinc-500">💼 Impacto de negocio: </span>
                          <span className="text-xs text-zinc-300">{issue.businessImpact}</span>
                        </div>
                      )}
                      <div className="text-xs text-zinc-500">
                        <span className="f-mono text-[10px] text-zinc-400 uppercase tracking-wider">Solución: </span>
                        {issue.suggestion}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Score + Summary */}
          <div className="space-y-4">
            {/* Score */}
            <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-6 text-center">
              <p className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest mb-4">
                Puntuación QA
              </p>
              <div className={`relative inline-block ${scoreGlowClass}`}>
                <svg width="120" height="120" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="#27272a" strokeWidth="10" />
                  {score !== undefined && (
                    <circle
                      cx="60" cy="60" r="50"
                      fill="none"
                      stroke={scoreColor}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 50}`}
                      strokeDashoffset={`${2 * Math.PI * 50 * (1 - score / 100)}`}
                      className="score-ring transition-all duration-1000"
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  {score !== undefined ? (
                    <span className={`f-brico text-4xl font-bold ${scoreTextClass}`}>
                      {score}
                    </span>
                  ) : isRunning ? (
                    <svg className="w-6 h-6 animate-spin text-zinc-500" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <span className="f-mono text-zinc-600 text-sm">—</span>
                  )}
                </div>
              </div>
              <div className="f-mono text-[10px] text-zinc-600 mt-2">sobre 100</div>
            </div>

            {/* Summary stats */}
            {report && (
              <>
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
                  <p className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest">
                    Resumen de tests
                  </p>
                  {[
                    { label: "Tests ejecutados", value: report.summary.totalTests, color: "text-zinc-100" },
                    { label: "Aprobados", value: report.summary.passedTests, color: "text-blue-400" },
                    { label: "Críticos", value: report.summary.criticalIssues, color: report.summary.criticalIssues > 0 ? "text-red-400" : "text-zinc-500" },
                    { label: "Advertencias", value: report.summary.warnings, color: report.summary.warnings > 0 ? "text-amber-400" : "text-zinc-500" },
                  ].map((s) => (
                    <div key={s.label} className="flex items-center justify-between">
                      <span className="text-xs text-zinc-400">{s.label}</span>
                      <span className={`f-mono text-sm font-semibold ${s.color}`}>{s.value}</span>
                    </div>
                  ))}
                </div>

                {/* Performance */}
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4">
                  <p className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest mb-3">
                    Rendimiento
                  </p>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-zinc-400">Tiempo de respuesta</span>
                    <span className={`f-mono text-sm font-semibold ${
                      report.performance.rating === "good" ? "text-blue-400" :
                      report.performance.rating === "needs-improvement" ? "text-amber-400" :
                      "text-red-400"
                    }`}>
                      {report.performance.responseTimeMs}ms
                    </span>
                  </div>
                  <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        report.performance.rating === "good" ? "bg-blue-500" :
                        report.performance.rating === "needs-improvement" ? "bg-amber-500" :
                        "bg-red-500"
                      }`}
                      style={{ width: `${Math.min((report.performance.responseTimeMs / 5000) * 100, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Recommendations */}
                {report.recommendations.length > 0 && (
                  <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4">
                    <p className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest mb-3">
                      Recomendaciones clave
                    </p>
                    <ol className="space-y-2">
                      {report.recommendations.map((rec, i) => (
                        <li key={i} className="flex gap-2 text-xs text-zinc-400">
                          <span className="f-mono text-blue-500 font-bold flex-shrink-0">{i + 1}.</span>
                          <span className="leading-relaxed">{rec}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Duration + Agent Stats */}
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4">
                  <p className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest mb-3">
                    Estadísticas
                  </p>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-zinc-500">Duración total</span>
                      <span className="f-mono text-xs text-zinc-200">{(report.durationMs / 1000).toFixed(1)}s</span>
                    </div>
                    {run?.agentStats && (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500">Iteraciones</span>
                          <span className="f-mono text-xs text-zinc-200">{run.agentStats.iterations}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500">Tool calls</span>
                          <span className="f-mono text-xs text-zinc-200">{run.agentStats.toolCallCount}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-zinc-500">Costo estimado</span>
                      <span className="f-mono text-xs text-zinc-200">~$0.19</span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AppSidebar>
  );
}

function LogLine({ event, done }: { event: StreamEvent; done?: boolean }) {
  switch (event.type) {
    case "status":
      return <div className="text-zinc-500 stream-line">› {event.message}</div>;

    case "thinking":
      return (
        <div className="text-zinc-600 italic stream-line whitespace-pre-wrap">
          {event.content.slice(0, 500)}
        </div>
      );

    case "tool_start":
      return (
        <div className="stream-line">
          <div className="text-blue-400 flex items-center gap-1.5">
            <span className={done ? "inline-block" : "animate-spin inline-block"}>⟳</span>
            <span className="text-zinc-600">[{event.tool}]</span>
            {event.description}
          </div>
          {event.inputPreview && (
            <div className="text-zinc-600 text-xs ml-5 mt-0.5 truncate">
              {event.inputPreview}
            </div>
          )}
        </div>
      );

    case "tool_result":
      return (
        <div className={`stream-line flex items-center gap-1.5 ${event.ok ? "text-blue-400" : "text-red-400"}`}>
          <span>{event.ok ? "✓" : "✗"}</span>
          <span className="text-zinc-600">[{event.tool}]</span>
          <span className="flex-1">{event.result}</span>
          {event.durationMs !== undefined && (
            <span className="text-zinc-600 text-[10px] ml-auto flex-shrink-0">{event.durationMs}ms</span>
          )}
        </div>
      );

    case "insight":
      return (
        <div className={`stream-line ${
          event.level === "error" ? "text-red-400" :
          event.level === "warning" ? "text-amber-400" :
          event.level === "success" ? "text-blue-400" :
          "text-zinc-400"
        }`}>
          {event.message}
        </div>
      );

    case "error":
      return <div className="text-red-400 stream-line">✗ Error: {event.message}</div>;

    default:
      return null;
  }
}

function StatusBadge({ status }: { status: string }) {
  const cfg =
    status === "pass" ? { bg: "bg-blue-500/10", border: "border-blue-500/20", text: "text-blue-400", label: "Aprobado" } :
    status === "warning" ? { bg: "bg-amber-500/10", border: "border-amber-500/20", text: "text-amber-400", label: "Advertencia" } :
    { bg: "bg-red-500/10", border: "border-red-500/20", text: "text-red-400", label: "Reprobado" };

  return (
    <div className={`f-mono text-[10px] px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.border} ${cfg.text}`}>
      {cfg.label}
    </div>
  );
}
