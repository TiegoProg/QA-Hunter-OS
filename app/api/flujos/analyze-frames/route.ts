import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const client = new Anthropic();

export async function POST(req: NextRequest) {
  const body = await req.json() as { frames?: string[]; context?: string };

  if (!body.frames || body.frames.length === 0) {
    return NextResponse.json({ error: "No frames provided" }, { status: 400 });
  }

  const frames = body.frames.slice(0, 12); // max 12 frames
  const context = body.context?.trim() ?? "";

  const imageContent = frames.map(frame => ({
    type: "image" as const,
    source: {
      type: "base64" as const,
      media_type: "image/jpeg" as const,
      data: frame,
    },
  }));

  const message = await client.messages.create({
    model: process.env.CLAUDE_MODEL ?? "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          ...imageContent,
          {
            type: "text",
            text: `Estas ${frames.length} imágenes son capturas de pantalla secuenciales de un usuario ejecutando un flujo en un sitio web.
${context ? `\nContexto proporcionado por el usuario: "${context}"\n` : ""}
Analiza las imágenes en orden e identifica:
1. Qué pasos ejecutó el usuario (navegación, clicks, formularios)
2. Cuál es la condición de éxito (qué pantalla/mensaje indica que el flujo fue exitoso)

Usa el contexto como guía para entender la intención del flujo. Genera una descripción en lenguaje natural, específica y accionable, que un agente de IA pueda reproducir para verificar que el flujo sigue funcionando. Describe los elementos por su contenido visual (texto del botón, título del formulario, etc.) — nunca por selectores CSS.

Responde ÚNICAMENTE con JSON válido, sin markdown:
{
  "flowDescription": "descripción paso a paso del flujo en español",
  "successCondition": "qué indica que el flujo se completó correctamente"
}`,
          },
        ],
      },
    ],
  });

  const raw = message.content[0].type === "text" ? message.content[0].text : "";

  try {
    const cleaned = raw.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(cleaned) as { flowDescription: string; successCondition: string };
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json(
      { error: "No se pudo parsear la respuesta", raw },
      { status: 500 }
    );
  }
}
