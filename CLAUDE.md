# Hunter QA — Guía de proyecto para Claude Code

## ¿Qué es este proyecto?

**Hunter QA** es un SaaS de QA automatizado para sitios web. Tiene dos componentes principales:

1. **Web App (Next.js 15)** — Dashboard para crear runs, ver resultados en tiempo real y consultar historial. Usa SSE streaming para mostrar el progreso del agente en vivo.

2. **Managed Agent (Anthropic)** — Agente de QA que corre en la infraestructura de Anthropic. Recibe una URL, elabora un test plan, lo ejecuta con herramientas (bash, web_search, Notion MCP, PDF skill) y genera un reporte estructurado.

Los dos componentes son independientes. La web app tiene su propio agente interno básico (`lib/agent/`). El Managed Agent es el producto principal para clientes.

---

## Stack técnico

| Capa | Tecnología |
|---|---|
| Framework | Next.js 15 (App Router) |
| Lenguaje | TypeScript 5.7 |
| Estilos | Tailwind CSS 3.4 |
| LLM SDK | @anthropic-ai/sdk 0.55+ |
| Storage | JSON file (`data/runs.json`) — MVP, sin DB |
| Streaming | SSE via ReadableStream (Next.js API routes) |
| Managed Agent | Anthropic Managed Agents API |
| Reportes | Notion MCP |
| CI | — (MVP, sin CI todavía) |

---

## Estructura del proyecto

```
Hunter QA/
├── CLAUDE.md                  ← este archivo
├── CHANGELOG.md               ← historial de versiones del agente
├── .env.example               ← variables requeridas
├── .gitignore
│
├── app/                       ← Next.js App Router
│   ├── layout.tsx             ← shell (header, footer)
│   ├── page.tsx               ← dashboard (URL form, runs recientes, pricing)
│   ├── globals.css
│   ├── api/
│   │   ├── runs/route.ts      ← GET lista runs, POST crea run
│   │   ├── runs/[id]/route.ts ← GET run por ID
│   │   └── qa/stream/route.ts ← GET SSE stream del agente
│   └── runs/[id]/page.tsx     ← vista detallada de un run
│
├── lib/
│   ├── types.ts               ← tipos compartidos (QARun, QAReport, StreamEvent…)
│   ├── store.ts               ← read/write de data/runs.json
│   └── agent/
│       ├── qa-agent.ts        ← loop de tool_use de Claude
│       ├── system-prompt.ts   ← system prompt del agente web
│       └── tools.ts           ← 5 tools: fetch_url, check_links, analyze_html, measure_performance, generate_report
│
├── agents/
│   └── webqa-agent.yaml       ← fuente de verdad del Managed Agent
│
├── scripts/
│   ├── deploy-agent.py        ← lee el YAML y actualiza el agente vía API
│   └── analyze-session.py     ← analiza logs de sesión: tokens, costos, tool calls
│
└── docs/
    ├── architecture.md        ← diagrama y decisiones de arquitectura
    ├── agent-playbook.md      ← guía completa del Managed Agent (anti-bot, tokens)
    └── decisions.md           ← ADRs: decisiones clave y su rationale
```

---

## Comandos esenciales

```bash
# Desarrollo
npm run dev          # inicia en http://localhost:3000
npm run build        # build de producción
npx tsc --noEmit     # type-check sin compilar

# Managed Agent
python3 scripts/deploy-agent.py          # despliega cambios en agents/webqa-agent.yaml
python3 scripts/analyze-session.py PATH  # analiza un archivo de session-events JSON

# Ver el agente actual
curl https://api.anthropic.com/v1/agents/agent_011Ca9VZxYA7ZvXySfr9d9HR \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "anthropic-beta: managed-agents-2026-04-01"
```

---

## Variables de entorno

```bash
ANTHROPIC_API_KEY=sk-ant-...   # requerida para la web app y los scripts
CLAUDE_MODEL=claude-sonnet-4-6 # modelo usado por el agente interno de la web app
```

Crear `.env.local` (no commitear, está en .gitignore).

---

## Managed Agent — datos clave

| Campo | Valor |
|---|---|
| Agent ID | `agent_011Ca9VZxYA7ZvXySfr9d9HR` |
| Versión actual | 8 |
| Modelo | claude-sonnet-4-6 |
| MCP servers | Notion (https://mcp.notion.com/mcp) |
| Skills | PDF (anthropic, latest) |
| Fuente de verdad | `agents/webqa-agent.yaml` |

Para modificar el agente: edita `agents/webqa-agent.yaml` y corre `python3 scripts/deploy-agent.py`. No edites el agente directo desde la consola sin actualizar el YAML.

---

## Convenciones de código

- **Sin comentarios innecesarios** — el código se explica con nombres
- **Sin abstracciones prematuras** — tres líneas similares están bien
- **TypeScript strict** — no usar `any`
- **Sin imports de `node:` modules** en archivos de client component
- El store (`lib/store.ts`) usa mutex implícito vía operaciones síncronas de JSON. Aceptable para MVP con baja concurrencia
- Los tipos de StreamEvent son discriminated unions — mantener así para que el client los pueda narrowear

---

## Patrones importantes en el código

### SSE streaming (app/api/qa/stream/route.ts)
El stream mantiene un heartbeat cada 15s para evitar timeout en proxies. El cliente (`app/runs/[id]/page.tsx`) lee chunks line-by-line buscando líneas que empiecen con `data: `.

### Tool loop (lib/agent/qa-agent.ts)
Max 15 iteraciones. El loop termina cuando `stop_reason === "end_turn"` o cuando el agente llama `generate_report`. Ese tool call especial extrae el reporte del `block.input.report` y rompe el loop.

### HTML analysis (lib/agent/tools.ts)
Regex puro, sin parser de DOM. Resuelve el target `es2018` en tsconfig. Si añades regex con flag `s` (dotAll) mantén `[\s\S]` en su lugar para compatibilidad.

---

## Cosas que NO hacer

- No agregar base de datos todavía — el JSON store es intencional para el MVP
- No agregar autenticación todavía — está en el roadmap pero fuera del MVP
- No usar `computer_use` en el Managed Agent para smoke tests — el costo en tokens es prohibitivo (ver docs/agent-playbook.md)
- No usar `web_fetch` para el sitio bajo prueba — tiene restricciones de red en el sandbox de Anthropic; usar bash curl con headers completos
- No hacer `curl -v` (verbose) — el output de TLS handshake llena el contexto innecesariamente

---

## Roadmap (fases)

- **Fase 1 (done):** MVP web app + agente interno + streaming
- **Fase 2 (en progreso):** Managed Agent optimizado con Notion + PDF
- **Fase 3:** Auth (NextAuth), multi-tenant, billing (Stripe)
- **Fase 4:** Slack MCP, Drive MCP, scheduled runs
- **Fase 5:** Multi-agent (orquestador + especialistas por tipo de test)
