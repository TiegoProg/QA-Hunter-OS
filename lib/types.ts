export interface AgentLogEntry {
  type: "thinking" | "tool_start" | "tool_result" | "insight" | "status";
  tool?: string;
  description?: string;
  inputPreview?: string;
  result?: string;
  ok?: boolean;
  durationMs?: number;
  content?: string;
  message?: string;
  level?: "info" | "success" | "warning" | "error";
  ts: number;
}

// ── Analysis types ────────────────────────────────────────────────────────────

export type AnalysisType = "smoke" | "seo" | "performance" | "functional" | "full_audit";

export const ANALYSIS_TYPES: Record<AnalysisType, { label: string; description: string }> = {
  smoke:       { label: "Smoke test",        description: "Verificación rápida: disponibilidad y errores críticos" },
  seo:         { label: "SEO profundo",       description: "Meta tags, estructura, indexación y Open Graph" },
  performance: { label: "Rendimiento",        description: "Core Web Vitals, TTFB y tiempos de carga" },
  functional:  { label: "Test funcional",     description: "Links rotos, CTAs y navegación principal" },
  full_audit:  { label: "Auditoría completa", description: "SEO, rendimiento, links y accesibilidad" },
};

// ── Business context ──────────────────────────────────────────────────────────

export interface BusinessContext {
  description: string;
  vitalPages: string;
  targetAudience: string;
  mainGoals: string;
  updatedAt: string;
}

// ── Scheduled runs ────────────────────────────────────────────────────────────

export type ScheduleFrequency = "daily" | "weekly" | "monthly";

export const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export interface ScheduledRun {
  enabled: boolean;
  frequency: ScheduleFrequency;
  analysisType: AnalysisType;
  hour: number;
  dayOfWeek?: number;
  dayOfMonth?: number;
  nextRunAt?: string;
  lastRunAt?: string;
  createdAt: string;
}

export interface DomainConfig {
  context?: BusinessContext;
  schedule?: ScheduledRun;
}

// ── Run ───────────────────────────────────────────────────────────────────────

export interface QARun {
  id: string;
  url: string;
  siteName: string;
  status: "pending" | "running" | "complete" | "failed";
  createdAt: string;
  completedAt?: string;
  report?: QAReport;
  error?: string;
  agentLog?: AgentLogEntry[];
  agentStats?: {
    iterations: number;
    toolCallCount: number;
    durationMs: number;
  };
  analysisType?: AnalysisType;
  businessContext?: BusinessContext;
}

export interface QAReport {
  runId: string;
  url: string;
  siteName: string;
  timestamp: string;
  durationMs: number;
  summary: {
    score: number;
    status: "pass" | "fail" | "warning";
    criticalIssues: number;
    warnings: number;
    passedTests: number;
    totalTests: number;
  };
  issues: Issue[];
  passedChecks: string[];
  performance: PerformanceMetrics;
  recommendations: string[];
}

export interface Issue {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low";
  category: "functional" | "performance" | "visual" | "technical";
  description: string;
  businessImpact: string;
  suggestion: string;
  evidence: {
    url?: string;
    metric?: string;
    value?: string | number;
  };
}

export interface PerformanceMetrics {
  responseTimeMs: number;
  rating: "good" | "needs-improvement" | "poor";
  lighthouseScore?: number;
  lcp?: MetricValue;
  cls?: MetricValue;
  fcp?: MetricValue;
  ttfb?: MetricValue;
  totalPageWeightKB?: number;
}

export interface MetricValue {
  value: number;
  rating: "good" | "needs-improvement" | "poor";
}

// ── Domain management ─────────────────────────────────────────────────────────

export interface Domain {
  id: string;
  url: string;
  siteName: string;
  addedAt: string;
}

export type PlanTier = "starter" | "pro" | "business";

export const PLAN_CONFIG: Record<PlanTier, { name: string; domains: number; runs: number; price: string }> = {
  starter:  { name: "Starter",  domains: 1,  runs: 30,  price: "$29" },
  pro:      { name: "Pro",      domains: 5,  runs: 200, price: "$79" },
  business: { name: "Business", domains: 15, runs: 600, price: "$199" },
};

// ── SSE stream events ─────────────────────────────────────────────────────────

export type StreamEvent =
  | { type: "status"; message: string }
  | { type: "thinking"; content: string }
  | { type: "tool_start"; tool: string; description: string; inputPreview?: string }
  | { type: "tool_result"; tool: string; result: string; ok: boolean; durationMs?: number }
  | { type: "insight"; message: string; level: "info" | "success" | "warning" | "error" }
  | { type: "agent_stats"; iterations: number; toolCallCount: number; totalMs: number }
  | { type: "complete"; report: QAReport }
  | { type: "error"; message: string };

export type StreamEventSender = (event: StreamEvent) => void;
