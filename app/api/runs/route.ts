import { NextResponse } from "next/server";
import { createRun, listRuns } from "@/lib/store";

export async function GET() {
  const runs = await listRuns();
  return NextResponse.json(runs);
}

export async function POST(request: Request) {
  try {
    const { url } = await request.json();

    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    // Basic URL validation
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url.startsWith("http") ? url : `https://${url}`);
    } catch {
      return NextResponse.json({ error: "Invalid URL format" }, { status: 400 });
    }

    const run = await createRun(parsedUrl.href);
    return NextResponse.json(run, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create run" }, { status: 500 });
  }
}
