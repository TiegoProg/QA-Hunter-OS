import { getRun, updateRun, saveReport } from "@/lib/store";
import { runQAAgent } from "@/lib/agent/qa-agent";
import { closeBrowser } from "@/lib/agent/browser";
import type { StreamEvent } from "@/lib/types";

export const maxDuration = 300; // 5 minutes

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const runId = searchParams.get("id");

  if (!runId) {
    return new Response("Missing run ID", { status: 400 });
  }

  const run = await getRun(runId);
  if (!run) {
    return new Response("Run not found", { status: 404 });
  }

  if (run.status === "complete" && run.report) {
    // Already done — return immediately with persisted log too
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const ev: StreamEvent = { type: "complete", report: run.report! };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
        controller.close();
      },
    });
    return new Response(stream, { headers: sseHeaders() });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: StreamEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // controller may be closed
        }
      };

      // Heartbeat to keep connection alive through proxies
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 15000);

      try {
        await updateRun(runId, { status: "running" });

        const { report, agentLog, agentStats } = await runQAAgent(run.url, runId, send);

        await saveReport(runId, report, agentLog, agentStats);

        send({ type: "complete", report });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        send({ type: "error", message });
        await updateRun(runId, { status: "failed", error: message });
      } finally {
        clearInterval(heartbeat);
        await closeBrowser();
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: sseHeaders() });
}

function sseHeaders() {
  return {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "Access-Control-Allow-Origin": "*",
  };
}
