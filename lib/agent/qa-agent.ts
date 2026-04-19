import Anthropic from "@anthropic-ai/sdk";
import { systemPrompt } from "./system-prompt";
import { qaTools, executeTool, getToolDescription, getInputPreview } from "./tools";
import type { QAReport, StreamEvent, StreamEventSender, AgentLogEntry } from "../types";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const MODEL = process.env.CLAUDE_MODEL ?? "claude-sonnet-4-6";

export async function runQAAgent(
  url: string,
  runId: string,
  send: StreamEventSender
): Promise<{ report: QAReport; agentLog: AgentLogEntry[]; agentStats: { iterations: number; toolCallCount: number; durationMs: number } }> {
  send({ type: "status", message: `Iniciando análisis QA para ${url}...` });

  const messages: Anthropic.MessageParam[] = [
    {
      role: "user",
      content: `Realiza un análisis QA completo de este sitio web: ${url}

Sigue el protocolo de testing:
1. Smoke test (fetch_url)
2. Si el HTML está vacío → browser_fetch para renderizar JS (SPA detection)
3. Análisis HTML (analyze_html)
4. Check de performance (measure_performance)
5. Verificación de links clave (check_links con links extraídos del HTML)
6. Genera el reporte final (generate_report)

Sé específico. Traduce cada hallazgo en impacto de negocio. Usa datos reales que descubras.`,
    },
  ];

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
          resultContent = JSON.stringify(result).slice(0, 12000);
          const durationMs = Date.now() - toolStart;

          const hasError =
            result &&
            typeof result === "object" &&
            "error" in result &&
            result.error;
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

    // Emit stats after each iteration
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
      if (!ok) return `HTTP ${status} — ${result.statusText ?? "Error"} (${ms}ms)`;
      return `HTTP ${status} OK — ${ms}ms, ${result.isHttps ? "HTTPS" : "solo HTTP"}`;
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
      const findings = result.findings as Array<{ type: string }> | undefined;
      if (findings) {
        const issues = findings.filter((f) => f.type === "issue");
        const passes = findings.filter((f) => f.type === "pass");
        return `${issues.length} issues, ${passes.length} checks OK`;
      }
      return "HTML analizado";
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
      return result.screenshotBase64
        ? `Screenshot capturado en ${ms}ms`
        : `Error al capturar screenshot`;
    }
    default:
      return "Listo";
  }
}
