import { NextResponse } from "next/server";
import { getDomainConfig, saveDomainContext } from "@/lib/store";
import type { BusinessContext } from "@/lib/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const config = await getDomainConfig(id);
  return NextResponse.json(config.context ?? null);
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json() as Partial<BusinessContext>;

  const context: BusinessContext = {
    description: body.description ?? "",
    vitalPages: body.vitalPages ?? "",
    targetAudience: body.targetAudience ?? "",
    mainGoals: body.mainGoals ?? "",
    updatedAt: new Date().toISOString(),
  };

  await saveDomainContext(id, context);
  return NextResponse.json(context);
}
