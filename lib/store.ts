import { supabase } from "./supabase";
import type {
  QARun, QAReport, AgentLogEntry, Domain, PlanTier,
  DomainConfig, BusinessContext, ScheduledRun, AnalysisType,
} from "./types";

// ── Row types (DB snake_case → app camelCase) ─────────────────────────────────

interface RunRow {
  id: string;
  url: string;
  site_name: string;
  status: string;
  created_at: string;
  completed_at: string | null;
  report: QAReport | null;
  error: string | null;
  agent_log: AgentLogEntry[] | null;
  agent_stats: QARun["agentStats"] | null;
  analysis_type: string | null;
  business_context: BusinessContext | null;
}

interface DomainRow {
  id: string;
  url: string;
  site_name: string;
  added_at: string;
}

interface DomainConfigRow {
  domain_id: string;
  context: BusinessContext | null;
  schedule: ScheduledRun | null;
}

interface SettingsRow {
  id: string;
  plan: string;
}

// ── Mappers ───────────────────────────────────────────────────────────────────

function runFromRow(row: RunRow): QARun {
  return {
    id: row.id,
    url: row.url,
    siteName: row.site_name,
    status: row.status as QARun["status"],
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
    report: row.report ?? undefined,
    error: row.error ?? undefined,
    agentLog: row.agent_log ?? undefined,
    agentStats: row.agent_stats ?? undefined,
    analysisType: (row.analysis_type as AnalysisType) ?? undefined,
    businessContext: row.business_context ?? undefined,
  };
}

function domainFromRow(row: DomainRow): Domain {
  return {
    id: row.id,
    url: row.url,
    siteName: row.site_name,
    addedAt: row.added_at,
  };
}

// ── Runs ──────────────────────────────────────────────────────────────────────

export async function createRun(
  url: string,
  opts?: { analysisType?: AnalysisType; businessContext?: BusinessContext }
): Promise<QARun> {
  let hostname = url;
  try { hostname = new URL(url).hostname; } catch { hostname = url.replace(/^https?:\/\//, "").split("/")[0]; }

  const id = `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const { data, error } = await supabase
    .from("runs")
    .insert({
      id,
      url,
      site_name: hostname,
      status: "pending",
      created_at: new Date().toISOString(),
      analysis_type: opts?.analysisType ?? null,
      business_context: opts?.businessContext ?? null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return runFromRow(data as RunRow);
}

export async function getRun(id: string): Promise<QARun | null> {
  const { data, error } = await supabase
    .from("runs")
    .select()
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return runFromRow(data as RunRow);
}

export async function listRuns(): Promise<QARun[]> {
  const { data } = await supabase
    .from("runs")
    .select()
    .order("created_at", { ascending: false })
    .limit(50);

  return (data ?? []).map(r => runFromRow(r as RunRow));
}

export async function updateRun(id: string, updates: Partial<QARun>): Promise<QARun | null> {
  const patch: Record<string, unknown> = {};
  if (updates.status !== undefined)      patch.status = updates.status;
  if (updates.completedAt !== undefined) patch.completed_at = updates.completedAt;
  if (updates.report !== undefined)      patch.report = updates.report;
  if (updates.error !== undefined)       patch.error = updates.error;
  if (updates.agentLog !== undefined)    patch.agent_log = updates.agentLog;
  if (updates.agentStats !== undefined)  patch.agent_stats = updates.agentStats;

  const { data, error } = await supabase
    .from("runs")
    .update(patch)
    .eq("id", id)
    .select()
    .single();

  if (error || !data) return null;
  return runFromRow(data as RunRow);
}

export async function saveReport(
  id: string,
  report: QAReport,
  agentLog?: AgentLogEntry[],
  agentStats?: QARun["agentStats"]
): Promise<void> {
  await updateRun(id, {
    status: "complete",
    report,
    completedAt: new Date().toISOString(),
    agentLog,
    agentStats,
  });
}

// ── Domains ───────────────────────────────────────────────────────────────────

export async function listDomains(): Promise<Domain[]> {
  const { data } = await supabase
    .from("domains")
    .select()
    .order("added_at", { ascending: false });

  return (data ?? []).map(r => domainFromRow(r as DomainRow));
}

export async function addDomain(url: string): Promise<Domain> {
  let siteName = url;
  try { siteName = new URL(url).hostname; } catch { siteName = url.replace(/^https?:\/\//, "").split("/")[0]; }

  let normalizedUrl = url;
  try { normalizedUrl = new URL(url).href; } catch { /* keep as-is */ }

  // Prevent duplicates
  const { data: existing } = await supabase.from("domains").select("id, url");
  const dup = (existing ?? []).find((d: { id: string; url: string }) => {
    try { return new URL(d.url).hostname === new URL(normalizedUrl).hostname; } catch { return d.url === normalizedUrl; }
  });
  if (dup) throw new Error(`El dominio ${siteName} ya está en tu panel`);

  const id = `dom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const { data, error } = await supabase
    .from("domains")
    .insert({ id, url: normalizedUrl, site_name: siteName, added_at: new Date().toISOString() })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return domainFromRow(data as DomainRow);
}

export async function removeDomain(id: string): Promise<boolean> {
  const { error } = await supabase.from("domains").delete().eq("id", id);
  return !error;
}

// ── Domain configs ────────────────────────────────────────────────────────────

export async function getAllDomainConfigs(): Promise<Record<string, DomainConfig>> {
  const { data } = await supabase.from("domain_configs").select();
  const map: Record<string, DomainConfig> = {};
  for (const row of (data ?? []) as DomainConfigRow[]) {
    map[row.domain_id] = {
      context: row.context ?? undefined,
      schedule: row.schedule ?? undefined,
    };
  }
  return map;
}

export async function getDomainConfig(domainId: string): Promise<DomainConfig> {
  const { data } = await supabase
    .from("domain_configs")
    .select()
    .eq("domain_id", domainId)
    .single();

  if (!data) return {};
  const row = data as DomainConfigRow;
  return {
    context: row.context ?? undefined,
    schedule: row.schedule ?? undefined,
  };
}

export async function saveDomainContext(domainId: string, context: BusinessContext): Promise<void> {
  const ctx = { ...context, updatedAt: new Date().toISOString() };
  await supabase.from("domain_configs").upsert(
    { domain_id: domainId, context: ctx, updated_at: new Date().toISOString() },
    { onConflict: "domain_id" }
  );
}

export async function saveDomainSchedule(domainId: string, schedule: ScheduledRun | null): Promise<void> {
  if (schedule === null) {
    // Remove schedule but keep context
    const { data } = await supabase.from("domain_configs").select("context").eq("domain_id", domainId).single();
    await supabase.from("domain_configs").upsert(
      { domain_id: domainId, context: (data as DomainConfigRow | null)?.context ?? null, schedule: null, updated_at: new Date().toISOString() },
      { onConflict: "domain_id" }
    );
  } else {
    const withNext = { ...schedule, nextRunAt: computeNextRun(schedule) };
    const { data } = await supabase.from("domain_configs").select("context").eq("domain_id", domainId).single();
    await supabase.from("domain_configs").upsert(
      { domain_id: domainId, context: (data as DomainConfigRow | null)?.context ?? null, schedule: withNext, updated_at: new Date().toISOString() },
      { onConflict: "domain_id" }
    );
  }
}

function computeNextRun(schedule: ScheduledRun): string {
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

// ── Settings ──────────────────────────────────────────────────────────────────

interface UserSettings {
  plan: PlanTier;
}

export async function getSettings(): Promise<UserSettings> {
  const { data } = await supabase
    .from("settings")
    .select()
    .eq("id", "default")
    .single();

  if (!data) return { plan: "starter" };
  return { plan: (data as SettingsRow).plan as PlanTier };
}

export async function updateSettings(updates: Partial<UserSettings>): Promise<UserSettings> {
  const current = await getSettings();
  const next = { ...current, ...updates };
  await supabase.from("settings").upsert({ id: "default", plan: next.plan }, { onConflict: "id" });
  return next;
}
