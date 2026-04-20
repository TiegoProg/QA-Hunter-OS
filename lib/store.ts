/**
 * Dual-mode store:
 *   - SUPABASE_URL set  → Supabase (production / Railway)
 *   - SUPABASE_URL not set → JSON files in /data (local dev)
 */
import type {
  QARun, QAReport, AgentLogEntry, Domain, PlanTier,
  DomainConfig, BusinessContext, ScheduledRun, AnalysisType,
} from "./types";

const USE_SUPABASE = !!process.env.SUPABASE_URL;

// ─────────────────────────────────────────────────────────────────────────────
// JSON store (local dev)
// ─────────────────────────────────────────────────────────────────────────────

import * as fs from "fs/promises";
import * as path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const RUNS_FILE = path.join(DATA_DIR, "runs.json");
const DOMS_FILE  = path.join(DATA_DIR, "domains.json");
const CFGS_FILE  = path.join(DATA_DIR, "domain-configs.json");
const SETT_FILE  = path.join(DATA_DIR, "settings.json");

async function readJSON<T>(file: string, fallback: T): Promise<T> {
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const raw = await fs.readFile(file, "utf-8");
    return JSON.parse(raw) as T;
  } catch { return fallback; }
}

async function writeJSON(file: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2));
}

// ── JSON: runs ────────────────────────────────────────────────────────────────

async function json_createRun(
  url: string,
  opts?: { analysisType?: AnalysisType; businessContext?: BusinessContext }
): Promise<QARun> {
  let hostname = url;
  try { hostname = new URL(url).hostname; } catch { hostname = url.replace(/^https?:\/\//, "").split("/")[0]; }

  const run: QARun = {
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    url,
    siteName: hostname,
    status: "pending",
    createdAt: new Date().toISOString(),
    analysisType: opts?.analysisType,
    businessContext: opts?.businessContext,
  };

  const runs = await readJSON<QARun[]>(RUNS_FILE, []);
  runs.unshift(run);
  await writeJSON(RUNS_FILE, runs);
  return run;
}

async function json_getRun(id: string): Promise<QARun | null> {
  const runs = await readJSON<QARun[]>(RUNS_FILE, []);
  return runs.find(r => r.id === id) ?? null;
}

async function json_listRuns(): Promise<QARun[]> {
  return readJSON<QARun[]>(RUNS_FILE, []);
}

async function json_updateRun(id: string, updates: Partial<QARun>): Promise<QARun | null> {
  const runs = await readJSON<QARun[]>(RUNS_FILE, []);
  const idx = runs.findIndex(r => r.id === id);
  if (idx === -1) return null;
  runs[idx] = { ...runs[idx], ...updates };
  await writeJSON(RUNS_FILE, runs);
  return runs[idx];
}

async function json_saveReport(
  id: string,
  report: QAReport,
  agentLog?: AgentLogEntry[],
  agentStats?: QARun["agentStats"]
): Promise<void> {
  await json_updateRun(id, {
    status: "complete",
    report,
    completedAt: new Date().toISOString(),
    agentLog,
    agentStats,
  });
}

// ── JSON: domains ─────────────────────────────────────────────────────────────

async function json_listDomains(): Promise<Domain[]> {
  return readJSON<Domain[]>(DOMS_FILE, []);
}

async function json_addDomain(url: string): Promise<Domain> {
  let siteName = url;
  try { siteName = new URL(url).hostname; } catch { siteName = url.replace(/^https?:\/\//, "").split("/")[0]; }
  let normalized = url;
  try { normalized = new URL(url).href; } catch { /* keep as-is */ }

  const domains = await readJSON<Domain[]>(DOMS_FILE, []);
  const dup = domains.find(d => {
    try { return new URL(d.url).hostname === new URL(normalized).hostname; } catch { return d.url === normalized; }
  });
  if (dup) throw new Error(`El dominio ${siteName} ya está en tu panel`);

  const domain: Domain = {
    id: `dom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    url: normalized,
    siteName,
    addedAt: new Date().toISOString(),
  };
  domains.unshift(domain);
  await writeJSON(DOMS_FILE, domains);
  return domain;
}

async function json_removeDomain(id: string): Promise<boolean> {
  const domains = await readJSON<Domain[]>(DOMS_FILE, []);
  const filtered = domains.filter(d => d.id !== id);
  if (filtered.length === domains.length) return false;
  await writeJSON(DOMS_FILE, filtered);
  return true;
}

// ── JSON: domain configs ──────────────────────────────────────────────────────

async function json_getAllDomainConfigs(): Promise<Record<string, DomainConfig>> {
  return readJSON<Record<string, DomainConfig>>(CFGS_FILE, {});
}

async function json_getDomainConfig(domainId: string): Promise<DomainConfig> {
  const all = await readJSON<Record<string, DomainConfig>>(CFGS_FILE, {});
  return all[domainId] ?? {};
}

async function json_saveDomainContext(domainId: string, context: BusinessContext): Promise<void> {
  const all = await readJSON<Record<string, DomainConfig>>(CFGS_FILE, {});
  all[domainId] = { ...all[domainId], context: { ...context, updatedAt: new Date().toISOString() } };
  await writeJSON(CFGS_FILE, all);
}

async function json_saveDomainSchedule(domainId: string, schedule: ScheduledRun | null): Promise<void> {
  const all = await readJSON<Record<string, DomainConfig>>(CFGS_FILE, {});
  if (schedule === null) {
    all[domainId] = { ...all[domainId], schedule: undefined };
  } else {
    all[domainId] = { ...all[domainId], schedule: { ...schedule, nextRunAt: computeNextRun(schedule) } };
  }
  await writeJSON(CFGS_FILE, all);
}

// ── JSON: settings ────────────────────────────────────────────────────────────

interface UserSettings { plan: PlanTier; }

async function json_getSettings(): Promise<UserSettings> {
  return readJSON<UserSettings>(SETT_FILE, { plan: "starter" });
}

async function json_updateSettings(updates: Partial<UserSettings>): Promise<UserSettings> {
  const current = await json_getSettings();
  const next = { ...current, ...updates };
  await writeJSON(SETT_FILE, next);
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// Supabase store (production)
// ─────────────────────────────────────────────────────────────────────────────

// Lazily imported so the module loads fine even without Supabase env vars
async function getSupabase() {
  const { supabase } = await import("./supabase");
  return supabase;
}

interface RunRow {
  id: string; url: string; site_name: string; status: string;
  created_at: string; completed_at: string | null;
  report: QAReport | null; error: string | null;
  agent_log: AgentLogEntry[] | null; agent_stats: QARun["agentStats"] | null;
  analysis_type: string | null; business_context: BusinessContext | null;
}
interface DomainRow { id: string; url: string; site_name: string; added_at: string; }
interface DomainConfigRow { domain_id: string; context: BusinessContext | null; schedule: ScheduledRun | null; }
interface SettingsRow { id: string; plan: string; }

function runFromRow(row: RunRow): QARun {
  return {
    id: row.id, url: row.url, siteName: row.site_name,
    status: row.status as QARun["status"], createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined, report: row.report ?? undefined,
    error: row.error ?? undefined, agentLog: row.agent_log ?? undefined,
    agentStats: row.agent_stats ?? undefined,
    analysisType: (row.analysis_type as AnalysisType) ?? undefined,
    businessContext: row.business_context ?? undefined,
  };
}
function domainFromRow(row: DomainRow): Domain {
  return { id: row.id, url: row.url, siteName: row.site_name, addedAt: row.added_at };
}

async function sb_createRun(url: string, opts?: { analysisType?: AnalysisType; businessContext?: BusinessContext }): Promise<QARun> {
  let hostname = url;
  try { hostname = new URL(url).hostname; } catch { hostname = url.replace(/^https?:\/\//, "").split("/")[0]; }
  const id = `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const db = await getSupabase();
  const { data, error } = await db.from("runs")
    .insert({ id, url, site_name: hostname, status: "pending", created_at: new Date().toISOString(), analysis_type: opts?.analysisType ?? null, business_context: opts?.businessContext ?? null })
    .select().single();
  if (error) throw new Error(error.message);
  return runFromRow(data as RunRow);
}

async function sb_getRun(id: string): Promise<QARun | null> {
  const db = await getSupabase();
  const { data, error } = await db.from("runs").select().eq("id", id).single();
  if (error || !data) return null;
  return runFromRow(data as RunRow);
}

async function sb_listRuns(): Promise<QARun[]> {
  const db = await getSupabase();
  const { data } = await db.from("runs").select().order("created_at", { ascending: false }).limit(50);
  return (data ?? []).map(r => runFromRow(r as RunRow));
}

async function sb_updateRun(id: string, updates: Partial<QARun>): Promise<QARun | null> {
  const patch: Record<string, unknown> = {};
  if (updates.status !== undefined)      patch.status = updates.status;
  if (updates.completedAt !== undefined) patch.completed_at = updates.completedAt;
  if (updates.report !== undefined)      patch.report = updates.report;
  if (updates.error !== undefined)       patch.error = updates.error;
  if (updates.agentLog !== undefined)    patch.agent_log = updates.agentLog;
  if (updates.agentStats !== undefined)  patch.agent_stats = updates.agentStats;
  const db = await getSupabase();
  const { data, error } = await db.from("runs").update(patch).eq("id", id).select().single();
  if (error || !data) return null;
  return runFromRow(data as RunRow);
}

async function sb_saveReport(id: string, report: QAReport, agentLog?: AgentLogEntry[], agentStats?: QARun["agentStats"]): Promise<void> {
  await sb_updateRun(id, { status: "complete", report, completedAt: new Date().toISOString(), agentLog, agentStats });
}

async function sb_listDomains(): Promise<Domain[]> {
  const db = await getSupabase();
  const { data } = await db.from("domains").select().order("added_at", { ascending: false });
  return (data ?? []).map(r => domainFromRow(r as DomainRow));
}

async function sb_addDomain(url: string): Promise<Domain> {
  let siteName = url;
  try { siteName = new URL(url).hostname; } catch { siteName = url.replace(/^https?:\/\//, "").split("/")[0]; }
  let normalized = url;
  try { normalized = new URL(url).href; } catch { /* keep as-is */ }
  const db = await getSupabase();
  const { data: existing } = await db.from("domains").select("id, url");
  const dup = (existing ?? []).find((d: { id: string; url: string }) => {
    try { return new URL(d.url).hostname === new URL(normalized).hostname; } catch { return d.url === normalized; }
  });
  if (dup) throw new Error(`El dominio ${siteName} ya está en tu panel`);
  const id = `dom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const { data, error } = await db.from("domains")
    .insert({ id, url: normalized, site_name: siteName, added_at: new Date().toISOString() })
    .select().single();
  if (error) throw new Error(error.message);
  return domainFromRow(data as DomainRow);
}

async function sb_removeDomain(id: string): Promise<boolean> {
  const db = await getSupabase();
  const { error } = await db.from("domains").delete().eq("id", id);
  return !error;
}

async function sb_getAllDomainConfigs(): Promise<Record<string, DomainConfig>> {
  const db = await getSupabase();
  const { data } = await db.from("domain_configs").select();
  const map: Record<string, DomainConfig> = {};
  for (const row of (data ?? []) as DomainConfigRow[]) {
    map[row.domain_id] = { context: row.context ?? undefined, schedule: row.schedule ?? undefined };
  }
  return map;
}

async function sb_getDomainConfig(domainId: string): Promise<DomainConfig> {
  const db = await getSupabase();
  const { data } = await db.from("domain_configs").select().eq("domain_id", domainId).single();
  if (!data) return {};
  const row = data as DomainConfigRow;
  return { context: row.context ?? undefined, schedule: row.schedule ?? undefined };
}

async function sb_saveDomainContext(domainId: string, context: BusinessContext): Promise<void> {
  const ctx = { ...context, updatedAt: new Date().toISOString() };
  const db = await getSupabase();
  await db.from("domain_configs").upsert({ domain_id: domainId, context: ctx, updated_at: new Date().toISOString() }, { onConflict: "domain_id" });
}

async function sb_saveDomainSchedule(domainId: string, schedule: ScheduledRun | null): Promise<void> {
  const db = await getSupabase();
  if (schedule === null) {
    const { data } = await db.from("domain_configs").select("context").eq("domain_id", domainId).single();
    await db.from("domain_configs").upsert({ domain_id: domainId, context: (data as DomainConfigRow | null)?.context ?? null, schedule: null, updated_at: new Date().toISOString() }, { onConflict: "domain_id" });
  } else {
    const withNext = { ...schedule, nextRunAt: computeNextRun(schedule) };
    const { data } = await db.from("domain_configs").select("context").eq("domain_id", domainId).single();
    await db.from("domain_configs").upsert({ domain_id: domainId, context: (data as DomainConfigRow | null)?.context ?? null, schedule: withNext, updated_at: new Date().toISOString() }, { onConflict: "domain_id" });
  }
}

async function sb_getSettings(): Promise<UserSettings> {
  const db = await getSupabase();
  const { data } = await db.from("settings").select().eq("id", "default").single();
  if (!data) return { plan: "starter" };
  return { plan: (data as SettingsRow).plan as PlanTier };
}

async function sb_updateSettings(updates: Partial<UserSettings>): Promise<UserSettings> {
  const current = await sb_getSettings();
  const next = { ...current, ...updates };
  const db = await getSupabase();
  await db.from("settings").upsert({ id: "default", plan: next.plan }, { onConflict: "id" });
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API — routes to the right implementation
// ─────────────────────────────────────────────────────────────────────────────

export const createRun         = USE_SUPABASE ? sb_createRun         : json_createRun;
export const getRun            = USE_SUPABASE ? sb_getRun            : json_getRun;
export const listRuns          = USE_SUPABASE ? sb_listRuns          : json_listRuns;
export const updateRun         = USE_SUPABASE ? sb_updateRun         : json_updateRun;
export const saveReport        = USE_SUPABASE ? sb_saveReport        : json_saveReport;
export const listDomains       = USE_SUPABASE ? sb_listDomains       : json_listDomains;
export const addDomain         = USE_SUPABASE ? sb_addDomain         : json_addDomain;
export const removeDomain      = USE_SUPABASE ? sb_removeDomain      : json_removeDomain;
export const getAllDomainConfigs= USE_SUPABASE ? sb_getAllDomainConfigs: json_getAllDomainConfigs;
export const getDomainConfig   = USE_SUPABASE ? sb_getDomainConfig   : json_getDomainConfig;
export const saveDomainContext = USE_SUPABASE ? sb_saveDomainContext : json_saveDomainContext;
export const saveDomainSchedule= USE_SUPABASE ? sb_saveDomainSchedule: json_saveDomainSchedule;
export const getSettings       = USE_SUPABASE ? sb_getSettings       : json_getSettings;
export const updateSettings    = USE_SUPABASE ? sb_updateSettings    : json_updateSettings;

// ── Shared utility ────────────────────────────────────────────────────────────

export function computeNextRun(schedule: ScheduledRun): string {
  const now = new Date();
  const next = new Date();
  next.setSeconds(0, 0);
  next.setMinutes(0);
  next.setHours(schedule.hour);

  if (schedule.frequency === "daily") {
    if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  } else if (schedule.frequency === "weekly") {
    const target = schedule.dayOfWeek ?? 1;
    let daysUntil = (target - now.getDay() + 7) % 7;
    if (daysUntil === 0 && next.getTime() <= now.getTime()) daysUntil = 7;
    next.setDate(now.getDate() + daysUntil);
  } else if (schedule.frequency === "monthly") {
    const day = schedule.dayOfMonth ?? 1;
    next.setDate(day);
    if (next.getTime() <= now.getTime()) {
      next.setMonth(next.getMonth() + 1);
      next.setDate(day);
    }
  }

  return next.toISOString();
}
