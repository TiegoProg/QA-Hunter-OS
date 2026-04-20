"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import AppSidebar from "@/app/components/AppSidebar";
import type {
  QARun, Domain, PlanTier, DomainConfig, AnalysisType,
  BusinessContext, ScheduledRun, ScheduleFrequency,
} from "@/lib/types";
import { PLAN_CONFIG, ANALYSIS_TYPES, DAY_NAMES } from "@/lib/types";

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
    <span className={`f-mono text-[10px] px-2.5 py-1 rounded-full border font-medium tracking-wider uppercase ${colors[plan]}`}>
      {cfg.name}
    </span>
  );
}

// ── Domain context modal ──────────────────────────────────────────────────────
function DomainContextModal({
  domain,
  context,
  onSave,
  onClose,
}: {
  domain: Domain;
  context?: BusinessContext;
  onSave: (domainId: string, ctx: Omit<BusinessContext, "updatedAt">) => Promise<void>;
  onClose: () => void;
}) {
  const [description, setDescription] = useState(context?.description ?? "");
  const [vitalPages, setVitalPages] = useState(context?.vitalPages ?? "");
  const [targetAudience, setTargetAudience] = useState(context?.targetAudience ?? "");
  const [mainGoals, setMainGoals] = useState(context?.mainGoals ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave(domain.id, { description, vitalPages, targetAudience, mainGoals });
    setSaving(false);
    setSaved(true);
    setTimeout(() => { setSaved(false); onClose(); }, 800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-700 shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h3 className="f-brico font-semibold text-zinc-100 text-lg">Contexto del negocio</h3>
            <p className="f-mono text-[11px] text-zinc-500 mt-0.5">{domain.siteName}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="text-xs text-zinc-500 mb-5 leading-relaxed mt-2">
          Esta información se guarda en la memoria del agente para este dominio. Cuanto más contexto le des, más precisos serán sus reportes.
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">¿Qué hace este negocio?</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              placeholder="Ej: E-commerce de ropa deportiva para mujeres. El 80% de ventas son online, con checkout en 3 pasos y sistema de fidelización."
              className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none resize-none transition-colors"
            />
          </div>
          <div>
            <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Páginas y secciones vitales</label>
            <textarea
              value={vitalPages}
              onChange={e => setVitalPages(e.target.value)}
              rows={2}
              placeholder="Ej: Página de inicio, /checkout, /productos, formulario de contacto, blog"
              className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none resize-none transition-colors"
            />
          </div>
          <div>
            <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Audiencia objetivo</label>
            <input
              type="text"
              value={targetAudience}
              onChange={e => setTargetAudience(e.target.value)}
              placeholder="Ej: Mujeres 25-45 años, Chile y Argentina, búsqueda orgánica y redes sociales"
              className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition-colors"
            />
          </div>
          <div>
            <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Objetivos de conversión principales</label>
            <input
              type="text"
              value={mainGoals}
              onChange={e => setMainGoals(e.target.value)}
              placeholder="Ej: Completar compra, suscripción al newsletter, solicitar demo"
              className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition-colors"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium transition-colors">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || saved || !description.trim()}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                saved
                  ? "bg-green-500/20 text-green-400 border border-green-500/30"
                  : "bg-blue-500 hover:bg-blue-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black"
              }`}
            >
              {saved ? (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Guardado
                </>
              ) : saving ? "Guardando..." : "Guardar contexto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Schedule modal ────────────────────────────────────────────────────────────
function ScheduleModal({
  domain,
  schedule,
  onSave,
  onDelete,
  onClose,
}: {
  domain: Domain;
  schedule?: ScheduledRun;
  onSave: (domainId: string, s: Omit<ScheduledRun, "nextRunAt" | "lastRunAt" | "createdAt">) => Promise<void>;
  onDelete: (domainId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [enabled, setEnabled] = useState(schedule?.enabled ?? true);
  const [frequency, setFrequency] = useState<ScheduleFrequency>(schedule?.frequency ?? "weekly");
  const [analysisType, setAnalysisType] = useState<AnalysisType>(schedule?.analysisType ?? "full_audit");
  const [hour, setHour] = useState(schedule?.hour ?? 9);
  const [dayOfWeek, setDayOfWeek] = useState(schedule?.dayOfWeek ?? 1);
  const [dayOfMonth, setDayOfMonth] = useState(schedule?.dayOfMonth ?? 1);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave(domain.id, {
      enabled,
      frequency,
      analysisType,
      hour,
      dayOfWeek: frequency === "weekly" ? dayOfWeek : undefined,
      dayOfMonth: frequency === "monthly" ? dayOfMonth : undefined,
    });
    setSaving(false);
    onClose();
  }

  async function handleDelete() {
    if (!confirm("¿Eliminar esta programación?")) return;
    setDeleting(true);
    await onDelete(domain.id);
    setDeleting(false);
    onClose();
  }

  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-700 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="f-brico font-semibold text-zinc-100 text-lg">Automatización</h3>
            <p className="f-mono text-[11px] text-zinc-500 mt-0.5">{domain.siteName}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {/* Enable toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-zinc-800 border border-zinc-700">
            <div>
              <div className="text-sm font-medium text-zinc-200">Análisis automático</div>
              <div className="f-mono text-[10px] text-zinc-500 mt-0.5">Activa o pausa esta programación</div>
            </div>
            <button
              type="button"
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${enabled ? "bg-blue-500" : "bg-zinc-600"}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`} />
            </button>
          </div>

          {/* Frequency */}
          <div>
            <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Frecuencia</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(["daily", "weekly", "monthly"] as ScheduleFrequency[]).map(f => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFrequency(f)}
                  className={`py-2 rounded-lg text-xs font-medium transition-colors border ${
                    frequency === f
                      ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                      : "bg-zinc-800 text-zinc-500 border-zinc-700 hover:text-zinc-300"
                  }`}
                >
                  {f === "daily" ? "Diario" : f === "weekly" ? "Semanal" : "Mensual"}
                </button>
              ))}
            </div>
          </div>

          {/* Day of week (if weekly) */}
          {frequency === "weekly" && (
            <div>
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Día de la semana</label>
              <div className="flex gap-1">
                {DAY_NAMES.map((name, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setDayOfWeek(i)}
                    className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      dayOfWeek === i
                        ? "bg-blue-500 text-black"
                        : "bg-zinc-800 text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Day of month (if monthly) */}
          {frequency === "monthly" && (
            <div>
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Día del mes</label>
              <input
                type="number"
                min={1}
                max={28}
                value={dayOfMonth}
                onChange={e => setDayOfMonth(Number(e.target.value))}
                className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none transition-colors"
              />
              <p className="f-mono text-[10px] text-zinc-600 mt-1">Máximo 28 para compatibilidad con todos los meses.</p>
            </div>
          )}

          {/* Hour */}
          <div>
            <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Hora de ejecución</label>
            <select
              value={hour}
              onChange={e => setHour(Number(e.target.value))}
              className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none transition-colors"
            >
              {hours.map(h => (
                <option key={h} value={h}>
                  {h.toString().padStart(2, "0")}:00 {h < 12 ? "AM" : "PM"}
                </option>
              ))}
            </select>
          </div>

          {/* Analysis type */}
          <div>
            <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">Tipo de análisis</label>
            <select
              value={analysisType}
              onChange={e => setAnalysisType(e.target.value as AnalysisType)}
              className="w-full bg-zinc-800 border border-zinc-700 focus:border-blue-500/50 rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none transition-colors"
            >
              {Object.entries(ANALYSIS_TYPES).map(([key, { label }]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 pt-1">
            {schedule && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-3 py-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm font-medium transition-colors border border-red-500/20"
              >
                {deleting ? "..." : "Eliminar"}
              </button>
            )}
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium transition-colors">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 disabled:bg-zinc-700 disabled:text-zinc-500 text-black font-semibold text-sm transition-colors"
            >
              {saving ? "Guardando..." : schedule ? "Guardar cambios" : "Crear programación"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Schedule card (compact display in Automatización section) ─────────────────
function ScheduleCard({
  domain,
  schedule,
  onEdit,
}: {
  domain: Domain;
  schedule?: ScheduledRun;
  onEdit: () => void;
}) {
  const nextRun = schedule?.nextRunAt ? new Date(schedule.nextRunAt) : null;
  const nextRunLabel = nextRun
    ? nextRun.toLocaleDateString("es-CL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : null;

  const freqLabel = schedule
    ? schedule.frequency === "daily"
      ? "Diario"
      : schedule.frequency === "weekly"
        ? `Semanal · ${DAY_NAMES[schedule.dayOfWeek ?? 1]}`
        : `Mensual · día ${schedule.dayOfMonth ?? 1}`
    : null;

  return (
    <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4 hover:border-zinc-700 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/30">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0 f-brico font-bold text-zinc-300 uppercase text-xs">
            {domain.siteName.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-zinc-100 truncate">{domain.siteName}</div>
            {schedule && (
              <div className={`f-mono text-[10px] mt-0.5 ${schedule.enabled ? "text-blue-400" : "text-zinc-600"}`}>
                {schedule.enabled ? "● Activo" : "○ Pausado"}
              </div>
            )}
          </div>
        </div>
        <button
          onClick={onEdit}
          className="flex-shrink-0 ml-2 p-1.5 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          title={schedule ? "Editar programación" : "Configurar automatización"}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
      </div>

      {schedule ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <svg className="w-3 h-3 text-zinc-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="f-mono text-[11px] text-zinc-400">{freqLabel} · {schedule.hour.toString().padStart(2, "0")}:00</span>
          </div>
          <div className="flex items-center gap-1.5">
            <svg className="w-3 h-3 text-zinc-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <span className="f-mono text-[11px] text-zinc-400">{ANALYSIS_TYPES[schedule.analysisType].label}</span>
          </div>
          {nextRunLabel && (
            <div className="flex items-center gap-1.5">
              <svg className="w-3 h-3 text-zinc-700 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="f-mono text-[11px] text-zinc-500">Próxima: {nextRunLabel}</span>
            </div>
          )}
        </div>
      ) : (
        <button
          onClick={onEdit}
          className="w-full mt-1 py-1.5 rounded-md border border-dashed border-zinc-700 hover:border-blue-500/40 text-zinc-600 hover:text-blue-400 f-mono text-[10px] uppercase tracking-wider transition-colors"
        >
          + Configurar
        </button>
      )}
    </div>
  );
}

// ── Domain card ───────────────────────────────────────────────────────────────
function DomainCard({
  domain, runs, config, onRunNow, onRemove, onConfigure,
}: {
  domain: Domain;
  runs: QARun[];
  config: DomainConfig;
  onRunNow: (url: string, domainId: string, analysisType: AnalysisType) => void;
  onRemove: (id: string) => void;
  onConfigure: (domain: Domain) => void;
}) {
  const completed = runs.filter(r => r.status === "complete" && r.report);
  const latest = completed[0];
  const score = latest?.report?.summary.score;
  const status = latest?.report?.summary.status;
  const scoreColor = score === undefined ? "text-zinc-500" : score >= 80 ? "text-blue-400" : score >= 60 ? "text-amber-400" : "text-red-400";
  const [removing, setRemoving] = useState(false);
  const [selectedType, setSelectedType] = useState<AnalysisType>("full_audit");

  const statusDot =
    status === "pass" ? "bg-blue-400" :
    status === "warning" ? "bg-amber-400" :
    status === "fail" ? "bg-red-400" : "bg-zinc-600";

  const lastRunDate = latest
    ? new Date(latest.createdAt).toLocaleDateString("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : null;

  const issues = latest?.report?.issues ?? [];
  const critical = issues.filter(i => i.severity === "critical").length;
  const high = issues.filter(i => i.severity === "high").length;
  const hasContext = !!(config.context?.description);

  async function handleRemove() {
    if (!confirm(`¿Eliminar ${domain.siteName} de tu panel?`)) return;
    setRemoving(true);
    onRemove(domain.id);
  }

  return (
    <div className={`rounded-xl bg-zinc-900 border border-zinc-800 p-5 transition-all hover:border-zinc-700 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/30 ${removing ? "opacity-40 pointer-events-none" : ""}`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center flex-shrink-0 f-brico font-bold text-zinc-300 uppercase text-base">
            {domain.siteName.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-zinc-100 truncate text-sm flex items-center gap-1.5">
              {domain.siteName}
              {hasContext && (
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" title="Contexto del negocio configurado" />
              )}
            </div>
            <div className="f-mono text-[11px] text-zinc-600 truncate">{domain.url}</div>
          </div>
        </div>
        <div className="flex items-center gap-1 ml-2 flex-shrink-0">
          <button
            onClick={() => onConfigure(domain)}
            className="p-1.5 rounded-md text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
            title="Contexto del negocio"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <button
            onClick={handleRemove}
            className="p-1.5 rounded-md text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="Eliminar dominio"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Score + stats */}
      <div className="flex items-center gap-4 mb-4">
        {score !== undefined ? (
          <div className="relative flex-shrink-0">
            <ScoreRing score={score} size={56} />
            <div className={`absolute inset-0 flex items-center justify-center f-brico text-sm font-bold ${scoreColor}`}>{score}</div>
          </div>
        ) : (
          <div className="w-14 h-14 flex-shrink-0 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full border-4 border-zinc-800 flex items-center justify-center">
              <span className="f-mono text-zinc-600 text-xs">—</span>
            </div>
          </div>
        )}
        <div className="flex-1 min-w-0">
          {latest ? (
            <>
              <div className="flex items-center gap-2 mb-1">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusDot}`} />
                <span className="f-mono text-[11px] text-zinc-400">{runs.length} análisis</span>
              </div>
              {(critical > 0 || high > 0) && (
                <div className="flex gap-1.5">
                  {critical > 0 && <span className="f-mono text-[10px] bg-red-500/15 text-red-400 px-1.5 py-0.5 rounded">{critical} crítico{critical !== 1 ? "s" : ""}</span>}
                  {high > 0 && <span className="f-mono text-[10px] bg-orange-500/15 text-orange-400 px-1.5 py-0.5 rounded">{high} alto{high !== 1 ? "s" : ""}</span>}
                </div>
              )}
              {critical === 0 && high === 0 && issues.length === 0 && (
                <span className="f-mono text-[11px] text-blue-400">Sin issues críticos</span>
              )}
              <div className="f-mono text-[10px] text-zinc-600 mt-1">{lastRunDate}</div>
            </>
          ) : (
            <div className="f-mono text-[11px] text-zinc-600">Sin análisis aún</div>
          )}
        </div>
      </div>

      {/* Analysis type selector */}
      <div className="mb-3">
        <select
          value={selectedType}
          onChange={e => setSelectedType(e.target.value as AnalysisType)}
          className="w-full f-mono text-[11px] bg-zinc-800 border border-zinc-700 hover:border-zinc-600 text-zinc-300 rounded-lg px-2.5 py-1.5 outline-none focus:border-blue-500/50 transition-colors cursor-pointer"
        >
          {Object.entries(ANALYSIS_TYPES).map(([key, { label, description }]) => (
            <option key={key} value={key} title={description}>{label}</option>
          ))}
        </select>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => onRunNow(domain.url, domain.id, selectedType)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 f-mono text-[11px] font-medium transition-colors border border-blue-500/20 hover:border-blue-500/30"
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
            className="flex items-center justify-center px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 f-mono text-[11px] transition-colors"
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
          <h3 className="f-brico font-semibold text-zinc-100 text-lg">Agregar dominio</h3>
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
                <div className="f-mono text-[10px] text-blue-400 font-medium mb-1 uppercase tracking-wider">Actualiza a {PLAN_CONFIG[upgrade].name}</div>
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
              <label className="f-mono text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5 block">URL del dominio</label>
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-zinc-800 border border-zinc-700 focus-within:border-blue-500/50 transition-colors">
                <svg className="w-4 h-4 text-zinc-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <input
                  type="text"
                  value={value}
                  onChange={e => setValue(e.target.value)}
                  placeholder="https://tu-empresa.com"
                  className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-600 outline-none f-mono"
                  autoFocus
                />
              </div>
              <p className="f-mono text-[10px] text-zinc-600 mt-1.5">Agrega el dominio principal. Podrás analizarlo cuando quieras.</p>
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
          <div className="f-mono text-[11px] text-zinc-600 mt-0.5 truncate">{run.url}</div>
        </div>
        <div className={`flex-shrink-0 f-mono text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-1 ${statusBadge}`}>
          {run.status === "running" && <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />}
          {statusLabel}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative flex-shrink-0">
          {score !== undefined ? (
            <>
              <ScoreRing score={score} size={44} />
              <div className={`absolute inset-0 flex items-center justify-center f-brico text-xs font-bold ${scoreColor}`}>{score}</div>
            </>
          ) : run.status === "running" ? (
            <div className="w-11 h-11 rounded-full border-4 border-zinc-800 border-t-blue-500 animate-spin" />
          ) : (
            <div className="w-11 h-11 rounded-full border-4 border-zinc-800 flex items-center justify-center">
              <span className="f-mono text-zinc-600 text-xs">—</span>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          {issues.length > 0 && (
            <>
              <div className="flex gap-1 mb-1.5 flex-wrap">
                {critical > 0 && <span className="f-mono text-[10px] bg-red-500/15 text-red-400 px-1.5 py-0.5 rounded">{critical}C</span>}
                {high > 0 && <span className="f-mono text-[10px] bg-orange-500/15 text-orange-400 px-1.5 py-0.5 rounded">{high}A</span>}
                {medium > 0 && <span className="f-mono text-[10px] bg-amber-500/15 text-amber-400 px-1.5 py-0.5 rounded">{medium}M</span>}
                {low > 0 && <span className="f-mono text-[10px] bg-zinc-700/60 text-zinc-500 px-1.5 py-0.5 rounded">{low}B</span>}
              </div>
              <div className="flex gap-0.5 h-1 rounded-full overflow-hidden bg-zinc-800">
                {critical > 0 && <div className="bg-red-500" style={{ flex: critical }} />}
                {high > 0 && <div className="bg-orange-500" style={{ flex: high }} />}
                {medium > 0 && <div className="bg-amber-500" style={{ flex: medium }} />}
                {low > 0 && <div className="bg-zinc-600" style={{ flex: low }} />}
              </div>
            </>
          )}
          {run.analysisType && (
            <div className="f-mono text-[10px] text-zinc-600 mt-1.5">{ANALYSIS_TYPES[run.analysisType].label}</div>
          )}
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between">
        <div className="f-mono text-[11px] text-zinc-600">
          {timeAgo(run.createdAt)} atrás · {new Date(run.createdAt).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
        </div>
        {run.agentStats && (
          <div className="f-mono text-[11px] text-zinc-600">
            {run.agentStats.toolCallCount} tools · {(run.agentStats.durationMs / 1000).toFixed(0)}s
          </div>
        )}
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
  const [domainConfigs, setDomainConfigs] = useState<Record<string, DomainConfig>>({});
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [configuringDomain, setConfiguringDomain] = useState<Domain | null>(null);
  const [schedulingDomain, setSchedulingDomain] = useState<Domain | null>(null);
  const [runningUrl, setRunningUrl] = useState("");
  const [runError, setRunError] = useState("");
  const [launching, setLaunching] = useState(false);

  const load = useCallback(async () => {
    const [domsRes, runsRes, settingsRes, configsRes] = await Promise.all([
      fetch("/api/domains").then(r => r.json()),
      fetch("/api/runs").then(r => r.json()),
      fetch("/api/settings").then(r => r.json()),
      fetch("/api/domain-configs").then(r => r.json()),
    ]);
    setDomains(Array.isArray(domsRes) ? domsRes : []);
    setRuns(Array.isArray(runsRes) ? runsRes : []);
    setPlan(settingsRes.plan ?? "starter");
    setDomainConfigs(configsRes && typeof configsRes === "object" ? configsRes as Record<string, DomainConfig> : {});
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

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

  async function handleRemoveDomain(id: string) {
    await fetch(`/api/domains/${id}`, { method: "DELETE" });
    setDomains(prev => prev.filter(d => d.id !== id));
  }

  async function handleRunNow(url: string, domainId: string, analysisType: AnalysisType) {
    setRunningUrl(url);
    setRunError("");
    setLaunching(true);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, domainId, analysisType }),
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

  async function handleSaveContext(domainId: string, ctx: Omit<BusinessContext, "updatedAt">) {
    await fetch(`/api/domains/${domainId}/context`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ctx),
    });
    const configsRes = await fetch("/api/domain-configs").then(r => r.json());
    setDomainConfigs(configsRes && typeof configsRes === "object" ? configsRes as Record<string, DomainConfig> : {});
  }

  async function handleSaveSchedule(
    domainId: string,
    s: Omit<ScheduledRun, "nextRunAt" | "lastRunAt" | "createdAt">
  ) {
    await fetch(`/api/domains/${domainId}/schedule`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(s),
    });
    const configsRes = await fetch("/api/domain-configs").then(r => r.json());
    setDomainConfigs(configsRes && typeof configsRes === "object" ? configsRes as Record<string, DomainConfig> : {});
  }

  async function handleDeleteSchedule(domainId: string) {
    await fetch(`/api/domains/${domainId}/schedule`, { method: "DELETE" });
    const configsRes = await fetch("/api/domain-configs").then(r => r.json());
    setDomainConfigs(configsRes && typeof configsRes === "object" ? configsRes as Record<string, DomainConfig> : {});
  }

  const planCfg = PLAN_CONFIG[plan];
  const limitReached = domains.length >= planCfg.domains;
  const completed = runs.filter(r => r.status === "complete" && r.report);
  const totalIssues = completed.reduce((a, r) => a + (r.report?.issues?.length ?? 0), 0);
  const avgScore = completed.length
    ? Math.round(completed.reduce((a, r) => a + (r.report?.summary.score ?? 0), 0) / completed.length)
    : null;

  const runsByDomain = (domain: Domain) =>
    runs.filter(r => {
      try { return new URL(r.url).hostname === new URL(domain.url).hostname; } catch { return r.siteName === domain.siteName; }
    });

  const activeSchedules = domains.filter(d => domainConfigs[d.id]?.schedule?.enabled).length;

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

        .stat-cell { transition: background .15s ease; }
        .stat-cell:hover { background: rgba(24,24,27,0.98); }
      `}</style>

      {showAddModal && (
        <AddDomainModal
          onAdd={handleAddDomain}
          onClose={() => setShowAddModal(false)}
          limitReached={limitReached}
          plan={plan}
        />
      )}

      {configuringDomain && (
        <DomainContextModal
          domain={configuringDomain}
          context={domainConfigs[configuringDomain.id]?.context}
          onSave={handleSaveContext}
          onClose={() => setConfiguringDomain(null)}
        />
      )}

      {schedulingDomain && (
        <ScheduleModal
          domain={schedulingDomain}
          schedule={domainConfigs[schedulingDomain.id]?.schedule}
          onSave={handleSaveSchedule}
          onDelete={handleDeleteSchedule}
          onClose={() => setSchedulingDomain(null)}
        />
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">

        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Panel</p>
            <h1 className="f-brico text-2xl font-bold text-white">Mi Panel</h1>
          </div>
          <div className="flex items-center gap-3">
            <PlanBadge plan={plan} />
            <div className="w-9 h-9 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 f-brico font-bold text-sm">
              D
            </div>
          </div>
        </div>

        {/* ── Stats — gap-px grid ── */}
        <div className="rounded-xl overflow-hidden border border-zinc-800/80 mb-10" style={{ background: "rgba(39,39,42,0.5)" }}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px">
            {[
              {
                label: "Análisis totales",
                value: runs.length,
                color: "text-white",
              },
              {
                label: "Issues detectados",
                value: totalIssues,
                color: totalIssues > 0 ? "text-red-400" : "text-white",
              },
              {
                label: "Score promedio",
                value: avgScore ?? "—",
                color: avgScore !== null
                  ? (avgScore >= 80 ? "text-blue-400" : avgScore >= 60 ? "text-amber-400" : "text-red-400")
                  : "text-zinc-500",
              },
              {
                label: "Dominios activos",
                value: `${domains.length} / ${planCfg.domains}`,
                color: limitReached ? "text-amber-400" : "text-white",
              },
            ].map(s => (
              <div key={s.label} className="stat-cell bg-zinc-950 px-5 py-5">
                <div className={`f-brico text-3xl font-bold ${s.color}`}>{s.value}</div>
                <div className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest mt-2">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Domains section ── */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Dominios</p>
              <div className="flex items-center gap-3">
                <h2 className="f-brico text-lg font-bold text-white">Mis dominios</h2>
                <div className="flex items-center gap-2">
                  <div className="w-20 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${limitReached ? "bg-amber-500" : "bg-blue-500"}`}
                      style={{ width: `${Math.min((domains.length / planCfg.domains) * 100, 100)}%` }}
                    />
                  </div>
                  <span className="f-mono text-[10px] text-zinc-500">{domains.length}/{planCfg.domains}</span>
                </div>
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
                <div key={i} className="h-64 rounded-xl bg-zinc-900 border border-zinc-800 animate-pulse" />
              ))}
            </div>
          ) : domains.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 border-dashed p-14 text-center"
              style={{ background: "radial-gradient(ellipse at 50% 0%, rgba(59,130,246,0.04) 0%, transparent 70%)" }}
            >
              <div className="w-14 h-14 rounded-xl bg-zinc-800/60 border border-zinc-700 flex items-center justify-center mx-auto mb-5">
                <svg className="w-7 h-7 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9" />
                </svg>
              </div>
              <p className="f-brico text-base font-semibold text-zinc-200 mb-1.5">Agrega tu primer dominio</p>
              <p className="text-xs text-zinc-600 mb-6">Tu plan <span className="text-zinc-400">{planCfg.name}</span> incluye hasta <span className="text-zinc-400">{planCfg.domains} dominio{planCfg.domains !== 1 ? "s" : ""}</span>.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-black text-sm font-semibold transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-500/20"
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
                  config={domainConfigs[domain.id] ?? {}}
                  onRunNow={handleRunNow}
                  onRemove={handleRemoveDomain}
                  onConfigure={setConfiguringDomain}
                />
              ))}
              {Array.from({ length: planCfg.domains - domains.length }).map((_, i) => (
                <button
                  key={`empty-${i}`}
                  onClick={() => setShowAddModal(true)}
                  className="h-64 rounded-xl border border-zinc-800 border-dashed flex flex-col items-center justify-center gap-2 text-zinc-700 hover:text-zinc-500 hover:border-zinc-600 transition-all group"
                >
                  <div className="w-10 h-10 rounded-full border-2 border-dashed border-zinc-800 group-hover:border-zinc-600 flex items-center justify-center transition-colors">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <span className="f-mono text-[10px] uppercase tracking-wider">Slot disponible</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Automatización section ── */}
        {domains.length > 0 && (
          <div className="mb-10">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Automatización</p>
                <div className="flex items-center gap-2">
                  <h2 className="f-brico text-lg font-bold text-white">Análisis programados</h2>
                  {activeSchedules > 0 && (
                    <span className="f-mono text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full">
                      {activeSchedules} activo{activeSchedules !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 mt-1">Programa análisis periódicos para detectar regresiones automáticamente</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {domains.map(domain => (
                <ScheduleCard
                  key={domain.id}
                  domain={domain}
                  schedule={domainConfigs[domain.id]?.schedule}
                  onEdit={() => setSchedulingDomain(domain)}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── Recent runs ── */}
        <div>
          <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-1">Historial</p>
          <h2 className="f-brico text-lg font-bold text-white mb-5">Últimos análisis</h2>
          {runs.length === 0 ? (
            <p className="f-mono text-[12px] text-zinc-600">Aún no hay análisis. Agrega un dominio y ejecútalo.</p>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-8 text-center shadow-2xl">
            <svg className="w-10 h-10 animate-spin text-blue-500 mx-auto mb-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <p className="f-brico text-base font-semibold text-zinc-100 mb-1">Iniciando análisis</p>
            <p className="f-mono text-[11px] text-zinc-500 truncate max-w-xs">{runningUrl}</p>
          </div>
        </div>
      )}
    </AppSidebar>
  );
}
