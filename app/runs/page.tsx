"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import AppSidebar from "@/app/components/AppSidebar";
import type { QARun, AgentLogEntry } from "@/lib/types";

// ── Utilities ─────────────────────────────────────────────────────────────────

function toLocalDate(isoStr: string): string {
  const d = new Date(isoStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function todayStr(): string {
  return toLocalDate(new Date().toISOString());
}

const MONTHS_ES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const DAYS_SHORT = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

// ── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: QARun["status"] }) {
  const cfg = {
    complete: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    failed:   "bg-red-500/10 text-red-400 border-red-500/20",
    running:  "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    pending:  "bg-zinc-700/50 text-zinc-400 border-zinc-700",
  }[status];
  const label = {
    complete: "Completo", failed: "Fallido", running: "Ejecutando", pending: "Pendiente",
  }[status];
  return (
    <span className={`inline-flex items-center gap-1 f-mono text-[10px] px-2 py-0.5 rounded-full border ${cfg}`}>
      {status === "running" && <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />}
      {label}
    </span>
  );
}

// ── Score ring ────────────────────────────────────────────────────────────────

function ScoreRing({ score }: { score: number }) {
  const color = score >= 80 ? "#34d399" : score >= 60 ? "#fbbf24" : "#f87171";
  const r = 16;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div className="relative w-12 h-12 flex-shrink-0">
      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r={r} fill="none" stroke="#27272a" strokeWidth="3.5" />
        <circle cx="20" cy="20" r={r} fill="none" stroke={color} strokeWidth="3.5"
          strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center f-mono text-[11px] font-bold text-zinc-100">
        {score}
      </span>
    </div>
  );
}

// ── Agent log row ─────────────────────────────────────────────────────────────

function LogRow({ entry }: { entry: AgentLogEntry }) {
  if (entry.type === "thinking") return null;

  const icon = entry.type === "tool_start"
    ? { bg: "bg-blue-500/10", text: "text-blue-400", sym: "▶" }
    : entry.type === "tool_result"
      ? { bg: entry.ok ? "bg-emerald-500/10" : "bg-red-500/10", text: entry.ok ? "text-emerald-400" : "text-red-400", sym: entry.ok ? "✓" : "✗" }
      : entry.type === "insight"
        ? { bg: "bg-amber-500/10", text: "text-amber-400", sym: "◆" }
        : { bg: "bg-zinc-800", text: "text-zinc-500", sym: "·" };

  const text =
    entry.type === "tool_start"  ? `${entry.tool}: ${entry.description ?? ""}` :
    entry.type === "tool_result" ? `${entry.tool} → ${(entry.result ?? "").slice(0, 100)}${(entry.result?.length ?? 0) > 100 ? "…" : ""}` :
    entry.type === "insight"     ? (entry.message ?? "") :
    (entry.message ?? entry.content ?? "");

  return (
    <div className="flex items-start gap-2 py-1.5 border-b border-zinc-800/40 last:border-0">
      <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5 ${icon.bg}`}>
        <span className={`text-[9px] font-bold ${icon.text}`}>{icon.sym}</span>
      </div>
      <p className="f-mono text-[11px] text-zinc-400 leading-relaxed flex-1 line-clamp-2">{text}</p>
      {entry.durationMs !== undefined && (
        <span className="f-mono text-[10px] text-zinc-700 flex-shrink-0">{entry.durationMs}ms</span>
      )}
    </div>
  );
}

// ── Run card ──────────────────────────────────────────────────────────────────

function RunCard({ run }: { run: QARun }) {
  const [expanded, setExpanded] = useState(false);
  const time = new Date(run.createdAt).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  const score = run.report?.summary.score;
  const issues = run.report?.issues ?? [];
  const log = (run.agentLog ?? []).filter(e => e.type !== "thinking");

  return (
    <div className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden transition-colors hover:border-zinc-700">
      {/* Header row */}
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center gap-4 px-4 py-3.5 text-left hover:bg-zinc-800/30 transition-colors"
      >
        {score !== undefined ? (
          <ScoreRing score={score} />
        ) : (
          <div className="w-12 h-12 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0">
            <span className="text-zinc-600 text-base">
              {run.status === "running" ? "⟳" : run.status === "failed" ? "✗" : "—"}
            </span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="f-brico font-semibold text-zinc-100 text-sm">{run.siteName}</span>
            <StatusBadge status={run.status} />
            {run.analysisType && (
              <span className="f-mono text-[9px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 border border-zinc-700">
                {run.analysisType.replace("_", " ")}
              </span>
            )}
          </div>
          <div className="f-mono text-[11px] text-zinc-600 truncate">{run.url}</div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {run.report && (
            <div className="text-right hidden sm:block">
              <div className="f-mono text-[10px] text-zinc-600">
                {run.report.summary.criticalIssues > 0 && (
                  <span className="text-red-400 mr-1">{run.report.summary.criticalIssues} críticos</span>
                )}
                {run.report.summary.passedTests}/{run.report.summary.totalTests} ok
              </div>
            </div>
          )}
          <span className="f-mono text-[11px] text-zinc-600">{time}</span>
          <svg
            className={`w-4 h-4 text-zinc-600 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Expanded */}
      {expanded && (
        <div className="border-t border-zinc-800 px-4 py-4 space-y-5">
          {/* Issues */}
          {issues.length > 0 && (
            <div>
              <div className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-3">
                Issues detectados
              </div>
              <div className="space-y-2.5">
                {issues.map(issue => {
                  const sev = {
                    critical: "bg-red-500/15 text-red-400 border-red-500/25",
                    high:     "bg-orange-500/15 text-orange-400 border-orange-500/25",
                    medium:   "bg-yellow-500/15 text-yellow-400 border-yellow-500/25",
                    low:      "bg-zinc-700/50 text-zinc-400 border-zinc-600",
                  }[issue.severity];
                  return (
                    <div key={issue.id} className="flex items-start gap-2.5">
                      <span className={`f-mono text-[9px] px-1.5 py-0.5 rounded border flex-shrink-0 mt-0.5 ${sev}`}>
                        {issue.severity.toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm text-zinc-200 font-medium leading-snug">{issue.title}</div>
                        <div className="f-mono text-[11px] text-zinc-500 mt-0.5 line-clamp-2 leading-relaxed">{issue.description}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Agent log */}
          {log.length > 0 && (
            <div>
              <div className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-2">
                Log del agente · {log.length} entradas
              </div>
              <div className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 max-h-60 overflow-y-auto">
                {log.map((entry, i) => <LogRow key={i} entry={entry} />)}
              </div>
            </div>
          )}

          {/* Error */}
          {run.error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2.5">
              <div className="f-mono text-[10px] text-red-400 uppercase tracking-wider mb-1">Error</div>
              <p className="f-mono text-xs text-red-300 break-all leading-relaxed">
                {run.error.length > 200 ? run.error.slice(0, 200) + "…" : run.error}
              </p>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-1 border-t border-zinc-800/60">
            <div className="flex items-center gap-4">
              {run.agentStats && (
                <>
                  <span className="f-mono text-[10px] text-zinc-600">{run.agentStats.iterations} iteraciones</span>
                  <span className="f-mono text-[10px] text-zinc-600">{run.agentStats.toolCallCount} tool calls</span>
                  <span className="f-mono text-[10px] text-zinc-600">{(run.agentStats.durationMs / 1000).toFixed(1)}s</span>
                </>
              )}
            </div>
            <Link
              href={`/runs/${run.id}`}
              className="f-mono text-[11px] text-blue-400 hover:text-blue-300 transition-colors"
            >
              Ver detalle completo →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Calendar ──────────────────────────────────────────────────────────────────

type RunsByDate = Record<string, QARun[]>;

interface CalendarProps {
  year: number;
  month: number;
  selected: string;
  rangeFrom: string;
  rangeTo: string;
  runsByDate: RunsByDate;
  onSelect: (d: string) => void;
  onPrev: () => void;
  onNext: () => void;
}

function Calendar({ year, month, selected, rangeFrom, rangeTo, runsByDate, onSelect, onPrev, onNext }: CalendarProps) {
  const today = todayStr();

  // Build day grid (Monday-first)
  const firstDow = new Date(year, month, 1).getDay();
  const monFirst = (firstDow + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();

  const cells: Array<{ date: string; day: number; current: boolean }> = [];

  for (let i = monFirst - 1; i >= 0; i--) {
    const d = daysInPrev - i;
    const pm = month === 0 ? 11 : month - 1;
    const py = month === 0 ? year - 1 : year;
    cells.push({ date: `${py}-${String(pm + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, day: d, current: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, day: d, current: true });
  }
  let nd = 1;
  while (cells.length % 7 !== 0) {
    const nm = month === 11 ? 0 : month + 1;
    const ny = month === 11 ? year + 1 : year;
    cells.push({ date: `${ny}-${String(nm + 1).padStart(2, "0")}-${String(nd).padStart(2, "0")}`, day: nd++, current: false });
  }

  const rFrom = rangeFrom && rangeTo ? (rangeFrom <= rangeTo ? rangeFrom : rangeTo) : rangeFrom;
  const rTo   = rangeFrom && rangeTo ? (rangeFrom <= rangeTo ? rangeTo : rangeFrom) : rangeTo;

  return (
    <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5 select-none">
      {/* Month nav */}
      <div className="flex items-center justify-between mb-5">
        <button onClick={onPrev} className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="text-center">
          <p className="f-brico font-semibold text-zinc-100 text-sm">{MONTHS_ES[month]}</p>
          <p className="f-mono text-[11px] text-zinc-500">{year}</p>
        </div>
        <button onClick={onNext} className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {DAYS_SHORT.map(d => (
          <div key={d} className="text-center f-mono text-[10px] text-zinc-600 py-1">{d}</div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map(({ date, day, current }) => {
          const runs = runsByDate[date] ?? [];
          const hasCom  = runs.some(r => r.status === "complete");
          const hasFail = runs.some(r => r.status === "failed");
          const hasRun  = runs.some(r => r.status === "running" || r.status === "pending");
          const isSelected  = !rangeFrom && date === selected;
          const isRangeEdge = (date === rFrom || date === rTo) && !!rangeFrom;
          const inRange     = !!rFrom && !!rTo && date > rFrom && date < rTo;
          const isToday     = date === today;

          return (
            <button
              key={date}
              onClick={() => onSelect(date)}
              className={`relative flex flex-col items-center justify-start pt-2 pb-3 rounded-lg h-11 transition-all ${
                isSelected || isRangeEdge
                  ? "bg-blue-500 text-black"
                  : inRange
                    ? "bg-blue-500/15 text-zinc-100"
                    : isToday
                      ? "bg-zinc-800 text-zinc-100 ring-1 ring-blue-500/40"
                      : current
                        ? "text-zinc-300 hover:bg-zinc-800"
                        : "text-zinc-700 hover:bg-zinc-800/40"
              }`}
            >
              <span className="f-mono text-[11px] font-medium leading-none">{day}</span>
              {(hasCom || hasFail || hasRun) && (
                <div className="flex gap-0.5 absolute bottom-1.5">
                  {hasCom  && <span className={`w-1 h-1 rounded-full ${isSelected || isRangeEdge ? "bg-black/40" : "bg-emerald-400"}`} />}
                  {hasFail && <span className={`w-1 h-1 rounded-full ${isSelected || isRangeEdge ? "bg-black/40" : "bg-red-400"}`} />}
                  {hasRun  && <span className={`w-1 h-1 rounded-full ${isSelected || isRangeEdge ? "bg-black/40" : "bg-yellow-400"}`} />}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function RunsHistoryPage() {
  const [runs, setRuns] = useState<QARun[]>([]);
  const [loading, setLoading] = useState(true);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [showRange, setShowRange] = useState(false);

  useEffect(() => {
    fetch("/api/runs")
      .then(r => r.json())
      .then((data: QARun[]) => { setRuns(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  // Index by local date
  const runsByDate = useMemo<RunsByDate>(() => {
    const map: RunsByDate = {};
    for (const run of runs) {
      const d = toLocalDate(run.createdAt);
      (map[d] ??= []).push(run);
    }
    return map;
  }, [runs]);

  // Runs to display (single date or range)
  const displayedRuns = useMemo<QARun[]>(() => {
    if (showRange && rangeFrom && rangeTo) {
      const from = rangeFrom <= rangeTo ? rangeFrom : rangeTo;
      const to   = rangeFrom <= rangeTo ? rangeTo   : rangeFrom;
      return runs
        .filter(r => { const d = toLocalDate(r.createdAt); return d >= from && d <= to; })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return (runsByDate[selectedDate] ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [runs, runsByDate, selectedDate, showRange, rangeFrom, rangeTo]);

  // Header label for the list
  const listLabel = useMemo(() => {
    if (showRange && rangeFrom && rangeTo) {
      const from = rangeFrom <= rangeTo ? rangeFrom : rangeTo;
      const to   = rangeFrom <= rangeTo ? rangeTo   : rangeFrom;
      const fD = new Date(from + "T12:00:00");
      const tD = new Date(to   + "T12:00:00");
      const sameYear = fD.getFullYear() === tD.getFullYear();
      const fStr = `${fD.getDate()} ${MONTHS_ES[fD.getMonth()]}${!sameYear ? " " + fD.getFullYear() : ""}`;
      const tStr = `${tD.getDate()} ${MONTHS_ES[tD.getMonth()]} ${tD.getFullYear()}`;
      return `${fStr} — ${tStr}`;
    }
    const isToday = selectedDate === todayStr();
    const d = new Date(selectedDate + "T12:00:00");
    return isToday
      ? `Hoy · ${d.getDate()} ${MONTHS_ES[d.getMonth()]} ${d.getFullYear()}`
      : `${d.getDate()} ${MONTHS_ES[d.getMonth()]} ${d.getFullYear()}`;
  }, [selectedDate, showRange, rangeFrom, rangeTo]);

  // Stats for visible calendar month
  const monthStats = useMemo(() => {
    const prefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`;
    const m = runs.filter(r => toLocalDate(r.createdAt).startsWith(prefix));
    const scored = m.filter(r => r.report);
    return {
      total:    m.length,
      complete: m.filter(r => r.status === "complete").length,
      failed:   m.filter(r => r.status === "failed").length,
      avgScore: scored.length > 0
        ? Math.round(scored.reduce((s, r) => s + r.report!.summary.score, 0) / scored.length)
        : null,
    };
  }, [runs, calYear, calMonth]);

  function handleDateSelect(date: string) {
    setSelectedDate(date);
    // Keep calendar in sync when clicking a day in prev/next month padding
    if (!showRange) {
      const d = new Date(date + "T12:00:00");
      setCalYear(d.getFullYear());
      setCalMonth(d.getMonth());
    }
  }

  function toggleRange() {
    const next = !showRange;
    setShowRange(next);
    if (!next) { setRangeFrom(""); setRangeTo(""); }
  }

  return (
    <AppSidebar>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=JetBrains+Mono:wght@400;500&display=swap');
        .f-brico { font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
        .f-mono  { font-family: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace; }
      `}</style>

      <div className="max-w-6xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Análisis</p>
          <h1 className="f-brico text-2xl font-bold text-white">Historial de Runs</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Consulta todos los análisis ejecutados por fecha o rango personalizado.
          </p>
        </div>

        <div className="flex gap-6 items-start">

          {/* ── Left: Calendar column ── */}
          <div className="w-72 flex-shrink-0 space-y-4">

            {/* Month summary stats */}
            {runs.length > 0 && (
              <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4">
                <p className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-3">
                  {MONTHS_ES[calMonth]} {calYear}
                </p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <div>
                    <div className="f-brico text-2xl font-bold text-white">{monthStats.total}</div>
                    <div className="f-mono text-[10px] text-zinc-600">Runs totales</div>
                  </div>
                  <div>
                    <div className="f-brico text-2xl font-bold text-blue-400">
                      {monthStats.avgScore ?? "—"}
                    </div>
                    <div className="f-mono text-[10px] text-zinc-600">Score promedio</div>
                  </div>
                  <div>
                    <div className="f-brico text-xl font-bold text-emerald-400">{monthStats.complete}</div>
                    <div className="f-mono text-[10px] text-zinc-600">Completados</div>
                  </div>
                  <div>
                    <div className="f-brico text-xl font-bold text-red-400">{monthStats.failed}</div>
                    <div className="f-mono text-[10px] text-zinc-600">Fallidos</div>
                  </div>
                </div>
              </div>
            )}

            {/* Calendar */}
            <Calendar
              year={calYear}
              month={calMonth}
              selected={selectedDate}
              rangeFrom={showRange ? rangeFrom : ""}
              rangeTo={showRange ? rangeTo : ""}
              runsByDate={runsByDate}
              onSelect={handleDateSelect}
              onPrev={() => {
                if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
                else setCalMonth(m => m - 1);
              }}
              onNext={() => {
                if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
                else setCalMonth(m => m + 1);
              }}
            />

            {/* Dot legend */}
            <div className="flex items-center gap-4 px-1">
              {[
                { color: "bg-emerald-400", label: "Completo" },
                { color: "bg-red-400",     label: "Fallido"  },
                { color: "bg-yellow-400",  label: "Activo"   },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${color}`} />
                  <span className="f-mono text-[10px] text-zinc-600">{label}</span>
                </div>
              ))}
            </div>

            {/* Range filter */}
            <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4">
              <button
                onClick={toggleRange}
                className="w-full flex items-center justify-between"
              >
                <span className={`f-mono text-[11px] font-medium transition-colors ${showRange ? "text-blue-400" : "text-zinc-400"}`}>
                  Rango personalizado
                </span>
                <div className={`relative w-8 h-4 rounded-full transition-colors ${showRange ? "bg-blue-500" : "bg-zinc-700"}`}>
                  <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${showRange ? "translate-x-4" : "translate-x-0.5"}`} />
                </div>
              </button>

              {showRange && (
                <div className="space-y-2.5 mt-4">
                  <div>
                    <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Desde</label>
                    <input
                      type="date"
                      value={rangeFrom}
                      onChange={e => setRangeFrom(e.target.value)}
                      className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2 f-mono text-xs text-zinc-100 outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Hasta</label>
                    <input
                      type="date"
                      value={rangeTo}
                      onChange={e => setRangeTo(e.target.value)}
                      className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2 f-mono text-xs text-zinc-100 outline-none transition-colors"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Right: Run list ── */}
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-3 mb-5">
              <h2 className="f-brico font-semibold text-zinc-100 text-lg">{listLabel}</h2>
              <span className="f-mono text-[11px] text-zinc-600">
                {loading ? "Cargando..." : `${displayedRuns.length} run${displayedRuns.length !== 1 ? "s" : ""}`}
              </span>
            </div>

            {loading ? (
              <div className="py-24 text-center">
                <svg className="w-6 h-6 animate-spin text-blue-400 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <p className="f-mono text-sm text-zinc-500">Cargando historial...</p>
              </div>
            ) : displayedRuns.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 border-dashed py-20 text-center"
                style={{ background: "radial-gradient(ellipse at 50% 0%, rgba(59,130,246,0.03) 0%, transparent 70%)" }}>
                <div className="w-12 h-12 rounded-xl bg-zinc-800/60 border border-zinc-700 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-6 h-6 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                  </svg>
                </div>
                <p className="f-brico font-semibold text-zinc-400 mb-1.5">Sin runs en esta fecha</p>
                <p className="f-mono text-xs text-zinc-600">
                  {showRange ? "Ajusta el rango de fechas" : "Selecciona otro día en el calendario"}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedRuns.map(run => <RunCard key={run.id} run={run} />)}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppSidebar>
  );
}
