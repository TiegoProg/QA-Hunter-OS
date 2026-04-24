import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt } from "./system-prompt";
import { qaTools, executeTool, getToolDescription, getInputPreview } from "./tools";
import type { QAReport, StreamEvent, StreamEventSender, AgentLogEntry, AnalysisType, BusinessContext } from "../types";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const MODEL = process.env.CLAUDE_MODEL ?? "claude-sonnet-4-6";

const USER_MESSAGES: Record<AnalysisType, (url: string) => string> = {
  smoke: (url) => `Realiza un smoke test rápido de: ${url}

Solo verifica:
1. Disponibilidad (fetch_url)
2. Si hay errores HTTP críticos
3. Genera el reporte final (generate_report)

Máximo 4 tool calls. No hagas análisis profundo.`,

  seo: (url) => `Realiza un análisis SEO profundo de: ${url}

Protocolo:
1. fetch_url — smoke test y obtener HTML estático
2. browser_fetch — SIEMPRE llamar para obtener domData (H1, meta tags, OG, structured data desde el DOM en vivo). Usar wait_for: "networkidle"
3. Usar domData del resultado de browser_fetch como fuente definitiva para todos los checks SEO
4. analyze_html — llamar SOLO para extraer links de navegación (check_links posterior)
5. measure_performance — timing básico
6. check_links — verificar links de nav extraídos
7. generate_report — reporte final

Prioriza: meta tags, H1-H6, Open Graph, Schema.org, canonical, robots, indexabilidad.`,

  performance: (url) => `Realiza un análisis de rendimiento de: ${url}

Protocolo:
1. Smoke test (fetch_url)
2. Si SPA → browser_fetch
3. Mide performance (measure_performance) — 2 veces para promedio
4. Analiza HTML en busca de problemas de rendimiento (analyze_html)
5. Genera el reporte final (generate_report)

Prioriza: TTFB, LCP estimado, tamaño de recursos, compresión, caché.`,

  functional: (url) => `Realiza un test funcional de: ${url}

Protocolo:
1. Smoke test (fetch_url)
2. Si SPA → browser_fetch para obtener links reales del DOM
3. Verifica links clave con check_links (nav, CTAs, footer, formularios)
4. Genera el reporte final (generate_report)

Prioriza: links rotos, 404s en navegación, CTAs no funcionales.`,

  full_audit: (url) => `Realiza un análisis QA completo de: ${url}

Protocolo:
1. Smoke test (fetch_url)
2. Si SPA → browser_fetch para renderizar JS
3. Análisis HTML completo (analyze_html)
4. Check de performance (measure_performance)
5. Verificación de links clave (check_links)
6. Genera el reporte final (generate_report)

Sé específico. Traduce cada hallazgo en impacto de negocio. Usa datos reales.`,
};

export async function runQAAgent(
  url: string,
  runId: string,
  send: StreamEventSender,
  opts?: {
    analysisType?: AnalysisType;
    businessContext?: BusinessContext;
  }
): Promise<{ report: QAReport; agentLog: AgentLogEntry[]; agentStats: { iterations: number; toolCallCount: number; durationMs: number } }> {
  const analysisType = opts?.analysisType ?? "full_audit";
  const businessContext = opts?.businessContext;

  send({ type: "status", message: `Iniciando análisis QA para ${url}...` });

  const userMessage = USER_MESSAGES[analysisType](url);

  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: userMessage },
  ];

  const systemPrompt = buildSystemPrompt({ analysisType, businessContext });

  const startTime = Date.now();
  let finalReport: QAReport | null = null;
  let iterations = 0;
  let toolCallCount = 0;
  const MAX_ITERATIONS = 15;
  const agentLog: AgentLogEntry[] = [];

  const log = (entry: Omit<AgentLogEntry, "ts">) => {
    agentLog.push({ ...entry, ts: Date.now() });
  };

  while (iterations < MAX_ITERATIONS) {
    iterations++;

    if (finalReport) break;

    let response: Anthropic.Message;
    try {
      response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 8192,
        system: systemPrompt,
        messages,
        tools: qaTools,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "API error";
      send({ type: "error", message: `Claude API error: ${msg}` });
      throw err;
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults: Anthropic.ToolResultBlockParam[] = [];

    for (const block of response.content) {
      if (block.type === "text" && block.text.trim()) {
        send({ type: "thinking", content: block.text });
        log({ type: "thinking", content: block.text });
      }

      if (block.type === "tool_use") {
        toolCallCount++;
        const input = block.input as Record<string, unknown>;
        const description = getToolDescription(block.name, input);
        const inputPreview = getInputPreview(block.name, input);
        const toolStart = Date.now();

        send({ type: "tool_start", tool: block.name, description, inputPreview });
        log({ type: "tool_start", tool: block.name, description, inputPreview });

        let resultContent: string;
        let toolOk = true;

        if (block.name === "generate_report") {
          const reportData = (input as { report: Partial<QAReport> }).report;
          finalReport = buildFinalReport(reportData, url, runId, startTime);
          resultContent = JSON.stringify({ success: true });
          const durationMs = Date.now() - toolStart;
          send({ type: "tool_result", tool: block.name, result: "Reporte generado exitosamente", ok: true, durationMs });
          log({ type: "tool_result", tool: block.name, result: "Reporte generado exitosamente", ok: true, durationMs });
        } else {
          const result = await executeTool(block.name, input);
          // For browser_fetch, put domData first so it's never cut off by the char limit
          if (block.name === "browser_fetch" && result && typeof result === "object") {
            const { html, ...rest } = result as Record<string, unknown>;
            const metaJson = JSON.stringify(rest);
            const htmlSnippet = typeof html === "string" ? html.slice(0, Math.max(0, 12000 - metaJson.length - 20)) : "";
            resultContent = JSON.stringify({ ...rest, html: htmlSnippet + (typeof html === "string" && html.length > htmlSnippet.length ? "\n<!-- [truncated] -->" : "") });
          } else {
            resultContent = JSON.stringify(result).slice(0, 12000);
          }
          const durationMs = Date.now() - toolStart;

          const hasError = result && typeof result === "object" && "error" in result && result.error;
          toolOk = !hasError;

          const resultSummary = formatToolResult(block.name, result as Record<string, unknown>);
          send({ type: "tool_result", tool: block.name, result: resultSummary, ok: toolOk, durationMs });
          log({ type: "tool_result", tool: block.name, result: resultSummary, ok: toolOk, durationMs });
        }

        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: resultContent,
        });
      }
    }

    send({
      type: "agent_stats",
      iterations,
      toolCallCount,
      totalMs: Date.now() - startTime,
    });

    if (response.stop_reason === "end_turn") break;
    if (finalReport) break;
    if (toolResults.length === 0) break;

    messages.push({ role: "user", content: toolResults });
  }

  if (!finalReport) {
    throw new Error("El agente QA no generó un reporte final");
  }

  const agentStats = {
    iterations,
    toolCallCount,
    durationMs: Date.now() - startTime,
  };

  return { report: finalReport, agentLog, agentStats };
}

function buildFinalReport(
  data: Partial<QAReport>,
  url: string,
  runId: string,
  startTime: number
): QAReport {
  const durationMs = Date.now() - startTime;
  let hostname = url;
  try { hostname = new URL(url).hostname; } catch { /* ignore */ }

  return {
    runId,
    url,
    siteName: hostname,
    timestamp: new Date().toISOString(),
    durationMs,
    summary: data.summary ?? {
      score: 0,
      status: "fail",
      criticalIssues: 0,
      warnings: 0,
      passedTests: 0,
      totalTests: 0,
    },
    issues: data.issues ?? [],
    passedChecks: data.passedChecks ?? [],
    performance: data.performance ?? { responseTimeMs: 0, rating: "poor" },
    recommendations: data.recommendations ?? [],
  };
}

function formatToolResult(name: string, result: Record<string, unknown>): string {
  if (!result) return "Sin resultado";
  if (result.error) return `Error: ${result.error}`;

  switch (name) {
    case "fetch_url": {
      const status = result.status as number;
      const ms = result.responseTimeMs as number;
      const ok = result.ok as boolean;
      const bodyLen = (result.bodyLength as number) ?? 0;
      const ct = result.contentType as string ?? "";
      const typeLabel = ct.includes("text/plain") ? "text/plain" : ct.includes("xml") ? "XML" : result.isHttps ? "HTTPS" : "solo HTTP";
      if (!ok) return `HTTP ${status} — ${result.statusText ?? "Error"} (${ms}ms)`;
      return `HTTP ${status} OK — ${ms}ms, ${typeLabel}, ${bodyLen} bytes`;
    }
    case "check_links": {
      const items = result as unknown as Array<{ url: string; status: number; ok: boolean }>;
      if (Array.isArray(items)) {
        const broken = items.filter((i) => !i.ok);
        return `${items.length} links verificados — ${broken.length} rotos, ${items.length - broken.length} OK`;
      }
      return "Links verificados";
    }
    case "analyze_html": {
      const links = result.links as unknown[] | undefined;
      const seo = result.seo as Record<string, unknown> | undefined;
      const linkCount = links?.length ?? 0;
      const isSPA = result.isLikelyUnrenderedSPA as boolean;
      const title = seo?.title ? `"${String(seo.title).slice(0, 40)}"` : "ausente";
      return `${linkCount} links extraídos, title: ${title}${isSPA ? " (SPA sin renderizar)" : ""}`;
    }
    case "measure_performance": {
      const avg = result.averageMs as number;
      const rating = result.rating as string;
      return `Promedio ${avg}ms — ${rating} (${result.interpretation ?? ""})`;
    }
    case "browser_fetch": {
      const ms = result.responseTimeMs as number;
      const hasJS = result.hasJSContent as boolean;
      const textLen = result.renderedTextLength as number;
      return `Renderizado en ${ms}ms — ${hasJS ? `${textLen} chars de contenido JS` : "sin contenido JS detectado"}`;
    }
    case "browser_screenshot": {
      const ms = result.responseTimeMs as number;
      return result.screenshotBase64 ? `Screenshot capturado en ${ms}ms` : `Error al capturar screenshot`;
    }
    default:
      return "Listo";
  }
}
