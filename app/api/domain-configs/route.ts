import { NextResponse } from "next/server";
import { getAllDomainConfigs } from "@/lib/store";

export async function GET() {
  const configs = await getAllDomainConfigs();
  return NextResponse.json(configs);
}
