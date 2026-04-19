import { listDomains, addDomain, getSettings } from "@/lib/store";
import { PLAN_CONFIG } from "@/lib/types";
import { NextResponse } from "next/server";

export async function GET() {
  const domains = await listDomains();
  return NextResponse.json(domains);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const url: string = (body.url ?? "").trim();

    if (!url) {
      return NextResponse.json({ error: "URL requerida" }, { status: 400 });
    }

    // Validate URL format
    try { new URL(url.startsWith("http") ? url : `https://${url}`); } catch {
      return NextResponse.json({ error: "URL inválida" }, { status: 400 });
    }

    // Enforce plan limit
    const [domains, settings] = await Promise.all([listDomains(), getSettings()]);
    const limit = PLAN_CONFIG[settings.plan].domains;
    if (domains.length >= limit) {
      return NextResponse.json(
        { error: `Tu plan ${PLAN_CONFIG[settings.plan].name} permite hasta ${limit} dominio${limit !== 1 ? "s" : ""}. Actualiza tu plan para agregar más.`, limitReached: true },
        { status: 403 }
      );
    }

    const normalizedUrl = url.startsWith("http") ? url : `https://${url}`;
    const domain = await addDomain(normalizedUrl);
    return NextResponse.json(domain, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
