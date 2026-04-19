import { NextResponse } from "next/server";
import { createRun, listRuns, getDomainConfig } from "@/lib/store";
import type { AnalysisType } from "@/lib/types";

export async function GET() {
  const runs = await listRuns();
  return NextResponse.json(runs);
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      url?: string;
      domainId?: string;
      analysisType?: AnalysisType;
    };

    const { url, domainId, analysisType } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url.startsWith("http") ? url : `https://${url}`);
    } catch {
      return NextResponse.json({ error: "Formato de URL inválido" }, { status: 400 });
    }

    // Look up business context from domain config if domainId provided
    let businessContext;
    if (domainId) {
      const config = await getDomainConfig(domainId);
      if (config.context?.description) businessContext = config.context;
    }

    const run = await createRun(parsedUrl.href, { analysisType, businessContext });
    return NextResponse.json(run, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear el análisis" }, { status: 500 });
  }
}
