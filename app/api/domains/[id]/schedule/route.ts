import { NextResponse } from "next/server";
import { getDomainConfig, saveDomainSchedule } from "@/lib/store";
import type { ScheduledRun } from "@/lib/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const config = await getDomainConfig(id);
  return NextResponse.json(config.schedule ?? null);
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json() as Partial<ScheduledRun>;

  const schedule: ScheduledRun = {
    enabled: body.enabled ?? true,
    frequency: body.frequency ?? "weekly",
    analysisType: body.analysisType ?? "full_audit",
    hour: body.hour ?? 9,
    dayOfWeek: body.dayOfWeek,
    dayOfMonth: body.dayOfMonth,
    lastRunAt: body.lastRunAt,
    createdAt: body.createdAt ?? new Date().toISOString(),
  };

  await saveDomainSchedule(id, schedule);

  const saved = await getDomainConfig(id);
  return NextResponse.json(saved.schedule);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await saveDomainSchedule(id, null);
  return NextResponse.json({ success: true });
}
