import { getSettings, updateSettings } from "@/lib/store";
import { NextResponse } from "next/server";

export async function GET() {
  const settings = await getSettings();
  return NextResponse.json(settings);
}

export async function PATCH(request: Request) {
  const body = await request.json();
  const settings = await updateSettings(body);
  return NextResponse.json(settings);
}
