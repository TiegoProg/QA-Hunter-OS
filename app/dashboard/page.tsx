"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { QARun, Domain, PlanTier } from "@/lib/types";
import { PLAN_CONFIG } from "@/lib/types";

// ── Score ring ────────────────────────────────────────────────────────────────
function ScoreRing({ score, size = 48 }: { score: number; size?: number }) {
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  const color = score >= 80 ? "#3b82f6" : score >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#27272a" strokeWidth="4" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="4"
        strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - score / 100)}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
    </svg>
  );
}

// ── Plan badge ────────────────────────────────────────────────────────────────
function PlanBadge({ plan }: { plan: PlanTier }) {
  const cfg = PLAN_CONFIG[plan];
  const colors: Record<PlanTier, string> = {
    starter: "bg-zinc-800 text-zinc-400 border-zinc-700",
    pro: "bg-blue-500/10 text-blue-400 border-blue-500/30",
    business: "bg-purple-500/10 text-purple-400 border-purple-500/30",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${colors[plan]}`}>
      {cfg.name}
    </span>
  );
}

// ── Domain card ───────────────────────────────────────────────────────────────
function DomainCard({
  domain, runs, onRunNow, onRemove,
}: {
  domain: Domain;
  runs: QARun[];
  onRunNow: (url: string) => void;
  onRemove: (id: string) => void;
}) {
  const completed = runs.filter(r => r.status === "complete" && r.report);
  const latest = completed[0];
  const score = latest?.report?.summary.score;
  const status = latest?.report?.summary.status;
  const scoreColor = score === undefined ? "text-zinc-500" : score >= 80 ? "text-blue-400" : score >= 60 ? "text-amber-400" : "text-red-400";
  const [removing, setRemoving] = useState(false);

  const statusDot =
    status === "pass" ? "bg-blue-400" :
    status === "warning" ? "bg-amber-400" :
    status === "fail" ? "bg-red-400" :
    "bg-zinc-600";

  const lastRunDate = latest
    ? new Date(latest.createdAt).toLocaleDateString("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : null;

  const issues = latest?.report?.issues ?? [];
  const critical = issues.filter(i => i.severity === "critical").length;
  const high = issues.filter(i => i.severity === "high").length;

  async function handleRemove() {
    if (!confirm(`¿Eliminar ${domain.siteName} de tu panel?`)) return;
    setRemoving(true);
    onRemove(domain.id);
  }

  return (
    <div className={`rounded-xl bg-zinc-900 border border-zinc-800 p-5 transition-opacity ${removing ? "opacity-40 pointer-events-none" : ""}`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0 font-bold text-zinc-400 uppercase text-base">
            {domain.siteName.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-zinc-100 truncate text-sm">{domain.siteName}</div>
            <div className="text-xs text-zinc-600 truncate">{domain.url}</div>
          </div>
        </div>
        {/* Remove btn */}
        <button
          onClick={handleRemove}
          className="ml-3 flex-shrink-0 p-1.5 rounded-md text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors"
          title="Eliminar dominio"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>

      {/* Score + stats */}
      <div className="flex items-center gap-4 mb-4">
        {score !== undefined ? (
          <div className="relative flex-shrink-0">
            <ScoreRing score={score} size={52} />
            <div className={`absolute inset-0 flex items-center justify-center text-sm font-bold ${scoreColor}`}>{score}</div>
          </div>
        ) : (
          <div className="w-13 h-13 flex-shrink-0 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full border-4 border-zinc-800 flex items-center justify-center">
              <span className="text-zinc-600 text-xs">—</span>
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0">
          {latest ? (
            <>
              <div className="flex items-center gap-2 mb-1">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusDot}`} />
                <span className="text-xs text-zinc-400">{runs.length} análisis realizados</span>
              </div>
              {(critical > 0 || high > 0) && (
                <div className="flex gap-1.5">
                  {critical > 0 && <span className="text-xs bg-red-500/15 text-red-400 px-1.5 py-0.5 rounded font-medium">{critical} crítico{critical !== 1 ? "s" : ""}</span>}
                  {high > 0 && <span className="text-xs bg-orange-500/15 text-orange-400 px-1.5 py-0.5 rounded font-medium">{high} alto{high !== 1 ? "s" : ""}</span>}
                </div>
              )}
              {critical === 0 && high === 0 && issues.length === 0 && (
                <span className="text-xs text-blue-400">Sin issues críticos</span>
              )}
              <div className="text-xs text-zinc-600 mt-1">Último: {lastRunDate}</div>
            </>
          ) : (
            <div className="text-xs text-zinc-600">Sin análisis aún</div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => onRunNow(domain.url)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-xs font-medium transition-colors border border-blue-500/20 hover:border-blue-500/30"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Analizar ahora
        </button>
        {latest && (
          <a
            href={`/runs/${latest.id}`}
            className="flex items-center justify-center px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-xs transition-colors"
            title="Ver último reporte"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </a>
        )}
      </div>
    </div>
  );
}

// ── Add domain modal ──────────────────────────────────────────────────────────
function AddDomainModal({
  onAdd, onClose, limitReached, plan,
}: {
  onAdd: (url: string) => Promise<void>;
  onClose: () => void;
  limitReached: boolean;
  plan: PlanTier;
}) {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const nextPlan: Record<PlanTier, PlanTier | null> = { starter: "pro", pro: "business", business: null };
  const upgrade = nextPlan[plan];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setLoading(true);
    setError("");
    try {
      await onAdd(value.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al agregar dominio");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-700 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-zinc-100">Agregar dominio</h3>
          <button onClick={onClose} className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {limitReached ? (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <p className="text-sm text-zinc-300 mb-1">Límite de dominios alcanzado</p>
            <p className="text-xs text-zinc-500 mb-5">
              Tu plan <span className="text-zinc-300">{PLAN_CONFIG[plan].name}</span> permite hasta{" "}
              <span className="text-zinc-300">{PLAN_CONFIG[plan].domains} dominio{PLAN_CONFIG[plan].domains !== 1 ? "s" : ""}</span>.
            </p>
            {upgrade && (
              <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-4 text-left">
                <div className="text-xs text-blue-400 font-medium mb-1">Actualiza a {PLAN_CONFIG[upgrade].name}</div>
                <div className="text-sm text-zinc-300 mb-3">
                  Hasta <span className="font-semibold">{PLAN_CONFIG[upgrade].domains} dominios</span> y{" "}
                  <span className="font-semibold">{PLAN_CONFIG[upgrade].runs} análisis/mes</span> por solo{" "}
                  <span className="font-semibold">{PLAN_CONFIG[upgrade].price}/mes</span>
                </div>
                <button className="w-full py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-black text-sm font-semibold transition-colors">
                  Actualizar a {PLAN_CONFIG[upgrade].name}
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-zinc-400 mb-1.5 block">URL del dominio</label>
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-zinc-800 border border-zinc-700 focus-within:border-blue-500/50 transition-colors">
                <svg className="w-4 h-4 text-zinc-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <input
                  type="text"
                  value={value}
                  onChange={e => setValue(e.target.value)}
                  placeholder="https://tu-empresa.com"
                  className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-600 outline-none"
                  autoFocus
                />
              </div>
              <p className="text-xs text-zinc-600 mt-1.5">Agrega el dominio principal. Podrás analizarlo cuando quieras.</p>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium transition-colors">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading || !value.trim()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold text-sm transition-colors"
              >
                {loading ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : "Agregar dominio"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ── Run card (compact) ────────────────────────────────────────────────────────
function RunCard({ run }: { run: QARun }) {
  const score = run.report?.summary.score;
  const status = run.report?.summary.status;
  const issues = run.report?.issues ?? [];
  const critical = issues.filter(i => i.severity === "critical").length;
  const high = issues.filter(i => i.severity === "high").length;
  const medium = issues.filter(i => i.severity === "medium").length;
  const low = issues.filter(i => i.severity === "low").length;
  const scoreColor = score === undefined ? "text-zinc-500" : score >= 80 ? "text-blue-400" : score >= 60 ? "text-amber-400" : "text-red-400";
  const statusBadge =
    run.status === "running" ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
    run.status === "failed" ? "bg-red-500/10 text-red-400 border-red-500/20" :
    status === "pass" ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
    status === "warning" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
    status === "fail" ? "bg-red-500/10 text-red-400 border-red-500/20" :
    "bg-zinc-800 text-zinc-400 border-zinc-700";
  const statusLabel =
    run.status === "running" ? "Analizando..." :
    run.status === "failed" ? "Fallido" :
    status === "pass" ? "Aprobado" :
    status === "warning" ? "Advertencia" :
    status === "fail" ? "Reprobado" : "Pendiente";

  const timeAgo = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 60000) return "ahora";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
    return `${Math.floor(diff / 86400000)}d`;
  };

  return (
    <a href={`/runs/${run.id}`}
      className="block p-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 hover:-translate-y-0.5 transition-all hover:shadow-xl hover:shadow-black/30 group"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 pr-3">
          <div className="font-medium text-zinc-100 truncate group-hover:text-white text-sm">{run.siteName}</div>
          <div className="text-xs text-zinc-600 mt-0.5 truncate">{run.url}</div>
        </div>
        <div className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full border flex items-center gap-1 ${statusBadge}`}>
          {run.status === "running" && <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />}
          {statusLabel}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative flex-shrink-0">
          {score !== undefined ? (
            <>
              <ScoreRing score={score} size={44} />
              <div className={`absolute inset-0 flex items-center justify-center text-xs font-bold ${scoreColor}`}>{score}</div>
            </>
          ) : run.status === "running" ? (
            <div className="w-11 h-11 rounded-full border-4 border-zinc-800 border-t-blue-500 animate-spin" />
          ) : (
            <div className="w-11 h-11 rounded-full border-4 border-zinc-800 flex items-center justify-center">
              <span className="text-zinc-600 text-xs">—</span>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          {issues.length > 0 && (
            <>
              <div className="flex gap-1 mb-1.5 flex-wrap">
                {critical > 0 && <span className="text-xs bg-red-500/15 text-red-400 px-1.5 py-0.5 rounded">{critical}C</span>}
                {high > 0 && <span className="text-xs bg-orange-500/15 text-orange-400 px-1.5 py-0.5 rounded">{high}A</span>}
                {medium > 0 && <span className="text-xs bg-amber-500/15 text-amber-400 px-1.5 py-0.5 rounded">{medium}M</span>}
                {low > 0 && <span className="text-xs bg-zinc-700/60 text-zinc-500 px-1.5 py-0.5 rounded">{low}B</span>}
              </div>
              <div className="flex gap-0.5 h-1 rounded-full overflow-hidden bg-zinc-800">
                {critical > 0 && <div className="bg-red-500" style={{ flex: critical }} />}
                {high > 0 && <div className="bg-orange-500" style={{ flex: high }} />}
                {medium > 0 && <div className="bg-amber-500" style={{ flex: medium }} />}
                {low > 0 && <div className="bg-zinc-600" style={{ flex: low }} />}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between">
        <div className="text-xs text-zinc-600">{timeAgo(run.createdAt)} atrás</div>
        {run.agentStats && <div className="text-xs text-zinc-600 font-mono">{run.agentStats.toolCallCount} tools · {(run.agentStats.durationMs / 1000).toFixed(0)}s</div>}
      </div>
    </a>
  );
}

// ── Main dashboard ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const router = useRouter();
  const [domains, setDomains] = useState<Domain[]>([]);
  const [runs, setRuns] = useState<QARun[]>([]);
  const [plan, setPlan] = useState<PlanTier>("starter");
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [runningUrl, setRunningUrl] = useState("");
  const [runError, setRunError] = useState("");
  const [launching, setLaunching] = useState(false);

  const load = useCallback(async () => {
    const [domsRes, runsRes, settingsRes] = await Promise.all([
      fetch("/api/domains").then(r => r.json()),
      fetch("/api/runs").then(r => r.json()),
      fetch("/api/settings").then(r => r.json()),
    ]);
    setDomains(Array.isArray(domsRes) ? domsRes : []);
    setRuns(Array.isArray(runsRes) ? runsRes : []);
    setPlan(settingsRes.plan ?? "starter");
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Add domain
  async function handleAddDomain(url: string) {
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Error al agregar");
    await load();
  }

  // Remove domain
  async function handleRemoveDomain(id: string) {
    await fetch(`/api/domains/${id}`, { method: "DELETE" });
    setDomains(prev => prev.filter(d => d.id !== id));
  }

  // Launch run
  async function handleRunNow(url: string) {
    setRunningUrl(url);
    setRunError("");
    setLaunching(true);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Error al iniciar análisis");
      }
      const run = await res.json();
      router.push(`/runs/${run.id}`);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Error desconocido");
      setLaunching(false);
      setRunningUrl("");
    }
  }

  const planCfg = PLAN_CONFIG[plan];
  const limitReached = domains.length >= planCfg.domains;
  const completed = runs.filter(r => r.status === "complete" && r.report);
  const totalIssues = completed.reduce((a, r) => a + (r.report?.issues?.length ?? 0), 0);
  const avgScore = completed.length
    ? Math.round(completed.reduce((a, r) => a + (r.report?.summary.score ?? 0), 0) / completed.length)
    : null;

  // Map runs to domains
  const runsByDomain = (domain: Domain) =>
    runs.filter(r => {
      try { return new URL(r.url).hostname === new URL(domain.url).hostname; } catch { return r.siteName === domain.siteName; }
    });

  return (
    <>
      {showAddModal && (
        <AddDomainModal
          onAdd={handleAddDomain}
          onClose={() => setShowAddModal(false)}
          limitReached={limitReached}
          plan={plan}
        />
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">

        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Mi Panel</h1>
            <p className="text-sm text-zinc-500 mt-0.5">Gestiona y monitorea tus sitios web</p>
          </div>
          <div className="flex items-center gap-3">
            <PlanBadge plan={plan} />
            <div className="w-9 h-9 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-semibold text-sm">
              D
            </div>
          </div>
        </div>

        {/* ── Stats ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
          {[
            { label: "Análisis totales", value: runs.length, color: "text-white" },
            { label: "Issues detectados", value: totalIssues, color: totalIssues > 0 ? "text-red-400" : "text-white" },
            { label: "Score promedio", value: avgScore ?? "—", color: avgScore !== null ? (avgScore >= 80 ? "text-blue-400" : avgScore >= 60 ? "text-amber-400" : "text-red-400") : "text-zinc-500" },
            { label: "Dominios activos", value: `${domains.length} / ${planCfg.domains}`, color: limitReached ? "text-amber-400" : "text-white" },
          ].map(s => (
            <div key={s.label} className="rounded-xl bg-zinc-900 border border-zinc-800 p-4">
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-zinc-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        {/* ── Domains section ── */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-zinc-100">Mis dominios</h2>
              {/* Usage bar */}
              <div className="flex items-center gap-2 ml-2">
                <div className="w-24 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${limitReached ? "bg-amber-500" : "bg-blue-500"}`}
                    style={{ width: `${Math.min((domains.length / planCfg.domains) * 100, 100)}%` }}
                  />
                </div>
                <span className="text-xs text-zinc-500">{domains.length}/{planCfg.domains}</span>
              </div>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                limitReached
                  ? "bg-zinc-800 text-zinc-500 cursor-pointer hover:bg-amber-500/10 hover:text-amber-400"
                  : "bg-blue-500 hover:bg-blue-400 text-black"
              }`}
            >
              {limitReached ? (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  Actualizar plan
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Agregar dominio
                </>
              )}
            </button>
          </div>

          {runError && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">
              {runError}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-52 rounded-xl bg-zinc-900 border border-zinc-800 animate-pulse" />
              ))}
            </div>
          ) : domains.length === 0 ? (
            <div className="rounded-xl bg-zinc-900 border border-zinc-800 border-dashed p-12 text-center">
              <div className="w-14 h-14 rounded-xl bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9" />
                </svg>
              </div>
              <p className="text-sm font-medium text-zinc-300 mb-1">Agrega tu primer dominio</p>
              <p className="text-xs text-zinc-600 mb-5">Tu plan {planCfg.name} incluye hasta {planCfg.domains} dominio{planCfg.domains !== 1 ? "s" : ""}.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-black text-sm font-semibold transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar dominio
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {domains.map(domain => (
                <DomainCard
                  key={domain.id}
                  domain={domain}
                  runs={runsByDomain(domain)}
                  onRunNow={handleRunNow}
                  onRemove={handleRemoveDomain}
                />
              ))}
              {/* Empty slots */}
              {Array.from({ length: planCfg.domains - domains.length }).map((_, i) => (
                <button
                  key={`empty-${i}`}
                  onClick={() => setShowAddModal(true)}
                  className="h-52 rounded-xl border border-zinc-800 border-dashed flex flex-col items-center justify-center gap-2 text-zinc-700 hover:text-zinc-500 hover:border-zinc-700 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-full border-2 border-dashed border-zinc-800 group-hover:border-zinc-600 flex items-center justify-center transition-colors">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <span className="text-xs">Slot disponible</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Recent runs ── */}
        <div>
          <h2 className="text-base font-semibold text-zinc-100 mb-4">Últimos análisis</h2>
          {runs.length === 0 ? (
            <p className="text-sm text-zinc-600">Aún no hay análisis. Agrega un dominio y ejecútalo.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {runs.slice(0, 8).map(run => (
                <RunCard key={run.id} run={run} />
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Launching overlay */}
      {launching && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-8 text-center shadow-2xl">
            <svg className="w-10 h-10 animate-spin text-blue-500 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <p className="text-sm font-medium text-zinc-100">Iniciando análisis</p>
            <p className="text-xs text-zinc-500 mt-1 truncate max-w-xs">{runningUrl}</p>
          </div>
        </div>
      )}
    </>
  );
}
