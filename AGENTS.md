# Hunter QA — Project Context for ChatGPT desktop / OpenAI Codex

> Este archivo es leído automáticamente por ChatGPT desktop y OpenAI Codex.
> **Lee `HANDOFF.md` primero** — contiene el estado exacto del proyecto, qué se hizo último y qué sigue.
> Este archivo tiene el contexto general y las convenciones del proyecto.

---

## Qué es Hunter QA
SaaS de QA automatizado para sitios web. Una web app (Next.js 15) con un agente de QA que corre en el servidor usando la API de Anthropic (Messages API, tool_use loop). Recibe una URL, ejecuta pruebas y genera un reporte estructurado en tiempo real via SSE.

**Objetivo comercial**: Venderse a clientes y empresas reales como herramienta de QA automatizado.

---

## Stack técnico
- Framework: Next.js 15 (App Router)
- Lenguaje: TypeScript 5.7 strict (sin `any`)
- Estilos: Tailwind CSS 3.4
- LLM: @anthropic-ai/sdk — Messages API con tool_use
- Browser automation: Playwright (Chromium headless, singleton)
- Storage: JSON en `/data` (dev) / Supabase (prod)
- Streaming: SSE via ReadableStream

---

## Estructura principal
```
app/
  layout.tsx, page.tsx (landing)
  components/AppSidebar.tsx
  dashboard/page.tsx
  runs/page.tsx, runs/[id]/page.tsx
  flujos/page.tsx
  glosario/page.tsx
  api/
    runs/route.ts, runs/[id]/route.ts
    qa/stream/route.ts         ← SSE stream, ejecuta el agente
    domains/route.ts, domains/[id]/route.ts
    settings/route.ts
lib/
  types.ts      ← tipos compartidos
  store.ts      ← dual-mode: JSON (dev) / Supabase (prod)
  agent/
    qa-agent.ts       ← loop Messages API
    tools.ts          ← 7 herramientas del agente
    browser.ts        ← Playwright
    system-prompt.ts  ← system prompt por tipo de análisis
```

---

## Comandos esenciales
```bash
npm run dev          # dev server → localhost:3000
npm run build        # build de producción
npx tsc --noEmit     # type-check (debe estar siempre limpio)
```

---

## Convenciones estrictas
1. TypeScript strict — nunca usar `any`
2. Sin comentarios innecesarios — el código se explica con nombres
3. `lib/supabase.ts` es server-side only — no importar en client components
4. Toda operación de datos pasa por las funciones exportadas de `lib/store.ts`
5. No agregar autenticación — está en Fase 4 del roadmap
6. No romper el dual-mode del store

---

## Fase actual y próximos pasos
Ver `HANDOFF.md` para el estado exacto.

Roadmap completo: `memory/roadmap.md`
