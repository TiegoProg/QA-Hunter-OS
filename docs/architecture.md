# Arquitectura — Hunter QA

## Componentes

```
┌─────────────────────────────────────────────────────────────┐
│  CLIENTE (browser)                                          │
│  · Dashboard (Next.js client component)                     │
│  · Vista de run con SSE stream en tiempo real               │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP / SSE
┌────────────────────────▼────────────────────────────────────┐
│  WEB APP (Next.js 15, App Router, Vercel-ready)             │
│                                                             │
│  GET/POST /api/runs        → lib/store.ts (data/runs.json)  │
│  GET /api/runs/[id]        → lee run por ID                 │
│  GET /api/qa/stream?id=    → inicia agente interno + SSE    │
└────────────┬──────────────────────────────┬─────────────────┘
             │                              │
             ▼                              ▼
┌────────────────────────┐    ┌─────────────────────────────┐
│  AGENTE INTERNO        │    │  MANAGED AGENT (Anthropic)   │
│  lib/agent/            │    │  agent_011Ca9VZxYA7ZvXySfr9 │
│  · qa-agent.ts         │    │                             │
│  · tools.ts (5 tools)  │    │  Tools: bash, web_search,   │
│  · system-prompt.ts    │    │         web_fetch            │
│                        │    │  MCP: Notion                 │
│  Modelo: sonnet-4-6    │    │  Skills: PDF                 │
│  Max 15 iterations     │    │  Modelo: sonnet-4-6          │
│  SSE streaming         │    │                             │
└────────────────────────┘    └─────────────────────────────┘
             │                              │
             ▼                              ▼
┌────────────────────────┐    ┌─────────────────────────────┐
│  STORAGE               │    │  OUTPUTS                    │
│  data/runs.json        │    │  · Reporte en chat          │
│  (últimos 50 runs)     │    │  · Página en Notion         │
└────────────────────────┘    └─────────────────────────────┘
```

## Dos agentes, dos propósitos

| | Agente interno (`lib/agent/`) | Managed Agent |
|---|---|---|
| **Acceso** | Desde la web app via SSE | Desde Claude.ai o API directa |
| **Herramientas** | 5 tools custom (fetch, links, html, perf, report) | bash, web_search, web_fetch, Notion MCP, PDF skill |
| **Streaming** | SSE en tiempo real al browser | SSE de Anthropic al cliente |
| **Storage** | Guarda en `data/runs.json` | No persiste (el reporte va a Notion) |
| **Estado** | MVP, funcional | Producción activa (v8) |
| **Costo/run** | ~$0.19 | ~$0.14–$0.26 optimizado |

## Flujo de un run (Web App)

```
1. Usuario ingresa URL en dashboard
2. POST /api/runs → crea run en data/runs.json (status: "pending")
3. Redirect a /runs/[id]
4. Client abre SSE connection a /api/qa/stream?id=runId
5. API route:
   a. updateRun(runId, {status: "running"})
   b. runQAAgent(url, runId, send) — inicia loop de tool_use
   c. Claude llama tools → send() emite eventos SSE al client
   d. Claude llama generate_report → saveReport(runId, report)
   e. send({type: "complete", report}) → cierra stream
6. Client renderiza reporte final
```

## Flujo de un run (Managed Agent)

```
1. Usuario abre sesión con el agente (Claude.ai / API)
2. Ingresa URL + tipo de run (o el agente lo pregunta)
3. Agente elabora test plan → espera confirmación
4. Usuario aprueba → agente ejecuta (bash curl, web_search, Notion MCP)
5. Agente reporta en chat y/o crea página en Notion
```

## Storage

El MVP usa un archivo JSON en `data/runs.json`. Se mantienen los últimos 50 runs. Decisión intencional para simplicidad del MVP — sin DB, sin migraciones.

Para escalar a multi-tenant se reemplazará por PostgreSQL (Supabase o PlanetScale), manteniendo la misma interfaz de `lib/store.ts`.

## SSE Streaming

El stream mantiene heartbeats cada 15 segundos para evitar timeout en proxies/CDNs. El formato es SSE estándar: `data: {JSON}\n\n`. El cliente parsea línea por línea buscando el prefijo `data: `.

Tipos de evento: `status`, `thinking`, `tool_start`, `tool_result`, `insight`, `complete`, `error`.

## Token cost management

Ver `docs/agent-playbook.md` para las reglas de optimización de tokens del Managed Agent.

El costo del agente interno es más predecible (siempre ~$0.19) porque tiene herramientas controladas. El Managed Agent puede variar según la complejidad del sitio y el número de turns.
