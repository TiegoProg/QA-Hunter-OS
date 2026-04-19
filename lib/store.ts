import fs from "fs/promises";
import path from "path";
import type { QARun, QAReport, AgentLogEntry, Domain, PlanTier } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const RUNS_FILE = path.join(DATA_DIR, "runs.json");
const DOMAINS_FILE = path.join(DATA_DIR, "domains.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readRuns(): Promise<QARun[]> {
  try {
    const data = await fs.readFile(RUNS_FILE, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function writeRuns(runs: QARun[]): Promise<void> {
  await ensureDir();
  await fs.writeFile(RUNS_FILE, JSON.stringify(runs, null, 2));
}

export async function createRun(url: string): Promise<QARun> {
  const runs = await readRuns();
  let hostname = url;
  try {
    hostname = new URL(url).hostname;
  } catch {
    hostname = url.replace(/^https?:\/\//, "").split("/")[0];
  }

  const run: QARun = {
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    url,
    siteName: hostname,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  runs.unshift(run);
  // Keep last 50 runs
  await writeRuns(runs.slice(0, 50));
  return run;
}

export async function getRun(id: string): Promise<QARun | null> {
  const runs = await readRuns();
  return runs.find((r) => r.id === id) ?? null;
}

export async function listRuns(): Promise<QARun[]> {
  return readRuns();
}

export async function updateRun(
  id: string,
  updates: Partial<QARun>
): Promise<QARun | null> {
  const runs = await readRuns();
  const idx = runs.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  runs[idx] = { ...runs[idx], ...updates };
  await writeRuns(runs);
  return runs[idx];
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

// ── Domain CRUD ───────────────────────────────────────────────────────────────

async function readDomains(): Promise<Domain[]> {
  try {
    const data = await fs.readFile(DOMAINS_FILE, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function writeDomains(domains: Domain[]): Promise<void> {
  await ensureDir();
  await fs.writeFile(DOMAINS_FILE, JSON.stringify(domains, null, 2));
}

export async function listDomains(): Promise<Domain[]> {
  return readDomains();
}

export async function addDomain(url: string): Promise<Domain> {
  const domains = await readDomains();
  let siteName = url;
  try {
    siteName = new URL(url).hostname;
  } catch {
    siteName = url.replace(/^https?:\/\//, "").split("/")[0];
  }

  // Normalize URL
  let normalizedUrl = url;
  try { normalizedUrl = new URL(url).href; } catch { /* keep as-is */ }

  // Prevent duplicates (by hostname)
  const exists = domains.find(d => {
    try { return new URL(d.url).hostname === new URL(normalizedUrl).hostname; } catch { return d.url === normalizedUrl; }
  });
  if (exists) throw new Error(`El dominio ${siteName} ya está en tu panel`);

  const domain: Domain = {
    id: `dom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    url: normalizedUrl,
    siteName,
    addedAt: new Date().toISOString(),
  };

  domains.unshift(domain);
  await writeDomains(domains);
  return domain;
}

export async function removeDomain(id: string): Promise<boolean> {
  const domains = await readDomains();
  const filtered = domains.filter(d => d.id !== id);
  if (filtered.length === domains.length) return false;
  await writeDomains(filtered);
  return true;
}

// ── User settings (plan tier) ─────────────────────────────────────────────────

interface UserSettings {
  plan: PlanTier;
}

export async function getSettings(): Promise<UserSettings> {
  try {
    const data = await fs.readFile(SETTINGS_FILE, "utf-8");
    return JSON.parse(data);
  } catch {
    return { plan: "starter" };
  }
}

export async function updateSettings(updates: Partial<UserSettings>): Promise<UserSettings> {
  const current = await getSettings();
  const next = { ...current, ...updates };
  await ensureDir();
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(next, null, 2));
  return next;
}
