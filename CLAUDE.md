# Hunter QA — Guía de proyecto para Claude Code

## ¿Qué es este proyecto?

**Hunter QA** es un SaaS de QA automatizado para sitios web. El producto es una **web app (Next.js 15)** con un agente de QA integrado que corre en el servidor de la aplicación — no en infraestructura externa.

El agente usa la **Messages API de Anthropic** en un loop local de tool_use. Recibe una URL, elabora un plan de pruebas, lo ejecuta con herramientas propias (fetch, links, HTML, performance, screenshots vía Playwright) y genera un reporte estructurado que se muestra en tiempo real vía SSE.

Existe también un artefacto separado en `agents/webqa-agent.yaml` — una definición de Managed Agent deployable vía script — pero **no está integrado en el flujo de runs de la web app**. Es un experimento independiente.

---

## Stack técnico

| Capa | Tecnología |
|---|---|
| Framework | Next.js 15 (App Router) |
| Lenguaje | TypeScript 5.7 |
| Estilos | Tailwind CSS 3.4 |
| LLM SDK | @anthropic-ai/sdk 0.55+ — Messages API |
| Storage local | JSON files en `/data` (dev sin variables de entorno) |
| Storage producción | Supabase (activado con `SUPABASE_URL`) |
| Browser | Playwright (Chromium headless) |
| Streaming | SSE via ReadableStream (Next.js API routes) |
| CI | — (MVP, sin CI todavía) |

---

## Estructura del proyecto

```
Hunter QA/
├── CLAUDE.md                        ← este archivo
├── CHANGELOG.md                     ← historial de versiones
├── .env.example                     ← variables requeridas
│
├── app/
│   ├── layout.tsx                   ← shell (sidebar, header)
│   ├── page.tsx                     ← landing / marketing
│   ├── globals.css
│   ├── components/
│   │   ├── AppSidebar.tsx           ← sidebar de navegación
│   │   └── RotatingWord.tsx
│   ├── dashboard/
│   │   └── page.tsx                 ← dashboard principal (dominios, runs recientes)
│   ├── runs/
│   │   ├── page.tsx                 ← historial de runs con calendario
│   │   └── [id]/page.tsx            ← vista detallada de un run (SSE live)
│   ├── flujos/
│   │   └── page.tsx                 ← módulo de flujos visuales
│   └── api/
│       ├── runs/route.ts            ← GET lista runs, POST crea run
│       ├── runs/[id]/route.ts       ← GET run por ID
│       ├── qa/stream/route.ts       ← GET SSE stream — ejecuta el agente local
│       ├── domains/route.ts         ← GET lista dominios, POST agrega dominio
│       ├── domains/[id]/route.ts    ← DELETE dominio
│       ├── domains/[id]/context/route.ts   ← POST guarda business context
│       ├── domains/[id]/schedule/route.ts  ← POST configura scheduled run
│       ├── domain-configs/route.ts  ← GET todos los configs de dominio
│       ├── flujos/analyze-frames/route.ts  ← POST análisis visual de frames (Vision)
│       └── settings/route.ts        ← GET/PATCH plan del usuario
│
├── lib/
│   ├── types.ts                     ← tipos compartidos (QARun, QAReport, Domain, StreamEvent…)
│   ├── store.ts                     ← dual-mode: JSON (dev) / Supabase (prod)
│   ├── supabase.ts                  ← cliente Supabase (server-side only)
│   └── agent/
│       ├── qa-agent.ts              ← loop Messages API (max 15 iter, tool_use)
│       ├── system-prompt.ts         ← system prompt del agente
│       ├── tools.ts                 ← 5 tools: fetch_url, check_links, analyze_html, measure_performance, generate_report
│       └── browser.ts               ← Playwright: browserFetch y browserScreenshot
│
├── agents/
│   └── webqa-agent.yaml             ← definición del Managed Agent (externo, no usado en la app)
│
├── scripts/
│   ├── deploy-agent.py              ← deploy manual del Managed Agent vía API
│   └── analyze-session.py           ← analiza logs de sesión: tokens, costos, tool calls
│
└── docs/
    ├── architecture.md
    ├── agent-playbook.md
    └── decisions.md
```

---

## Comandos esenciales

```bash
# Desarrollo
npm run dev          # inicia en http://localhost:3000
npm run build        # build de producción
npx tsc --noEmit     # type-check sin compilar

# Managed Agent (script separado, no afecta la web app)
python3 scripts/deploy-agent.py          # despliega agents/webqa-agent.yaml
python3 scripts/analyze-session.py PATH  # analiza un archivo de session-events JSON
```

---

## Variables de entorno

```bash
# Requeridas para la web app
ANTHROPIC_API_KEY=sk-ant-...        # para el agente local (Messages API)
CLAUDE_MODEL=claude-sonnet-4-6      # modelo del agente (default: claude-sonnet-4-6)

# Opcionales — activan Supabase en lugar de JSON local
SUPABASE_URL=https://...
SUPABASE_SERVICE_ROLE_KEY=...
```

Crear `.env.local` (no commitear, está en .gitignore).

**Storage**: si `SUPABASE_URL` está definida, el store usa Supabase. Si no, usa archivos JSON en `/data`. La lógica de switching está en `lib/store.ts`.

---

## Managed Agent — contexto

El archivo `agents/webqa-agent.yaml` define un Managed Agent en la API de Anthropic con Notion MCP, PDF skill y sistema anti-bot avanzado. **No está conectado a la web app** — es un artefacto externo que se puede invocar directamente desde la API de Anthropic o desde clientes que usen la beta `managed-agents-2026-04-01`.

| Campo | Valor |
|---|---|
| Agent ID | `agent_011Ca9VZxYA7ZvXySfr9d9HR` |
| Modelo | claude-sonnet-4-6 |
| MCP servers | Notion (https://mcp.notion.com/mcp) |
| Skills | PDF (anthropic, latest) |

Para modificar: edita `agents/webqa-agent.yaml` y corre `python3 scripts/deploy-agent.py`.

---

## Convenciones de código

- **Sin comentarios innecesarios** — el código se explica con nombres
- **Sin abstracciones prematuras** — tres líneas similares están bien
- **TypeScript strict** — no usar `any`
- **Sin imports de `node:` modules** en archivos de client component
- **`lib/supabase.ts` es server-side only** — nunca importar en client components
- Los tipos de StreamEvent son discriminated unions — mantener así para narrowing en el cliente

---

## Patrones importantes en el código

### SSE streaming (app/api/qa/stream/route.ts)
Heartbeat cada 15s para evitar timeout en proxies. El cliente (`app/runs/[id]/page.tsx`) lee chunks line-by-line buscando líneas que empiecen con `data: `.

### Tool loop (lib/agent/qa-agent.ts)
Messages API, max 15 iteraciones. El loop termina cuando `stop_reason === "end_turn"` o cuando el agente llama `generate_report`. Ese tool call extrae el reporte de `block.input.report` y rompe el loop.

### Browser tool (lib/agent/browser.ts)
Playwright Chromium headless con `--no-sandbox`. Singleton de instancia reutilizable. `browserFetch` retorna HTML renderizado post-JS (útil para SPAs). `browserScreenshot` retorna JPEG base64.

### HTML analysis (lib/agent/tools.ts)
Regex puro, sin parser de DOM. Target `es2018` en tsconfig — usar `[\s\S]` en lugar de flag `s` (dotAll) para compatibilidad.

### Dual-mode store (lib/store.ts)
La variable `USE_SUPABASE = !!process.env.SUPABASE_URL` decide el backend al iniciar el proceso. Las funciones públicas exportadas (`createRun`, `listDomains`, etc.) son las mismas en ambos modos.

---

## Cosas que NO hacer

- No romper el dual-mode del store — toda operación de datos debe ir por las funciones exportadas de `lib/store.ts`
- No agregar autenticación todavía — está en el roadmap pero fuera del MVP
- No importar `lib/supabase.ts` directamente en componentes — usar el store
- No hacer `curl -v` (verbose) en las tools del agente — el output de TLS handshake llena el contexto

---

## Roadmap (fases)

- **Fase 1 (done):** MVP web app + agente interno + streaming
- **Fase 2 (done):** Supabase dual-mode, módulo Dominios, módulo Flujos, Playwright browser tool, Glosario, fixes fetch_url/analyze_html
- **Fase 3 (siguiente):** Browser tools avanzados — browserConsoleErrors, browserNetworkErrors, browserTestClick en browser.ts
- **Fase 4:** Auth (NextAuth), multi-tenant, Supabase como único storage
- **Fase 5:** Billing (Stripe), límites reales por plan, trial 14 días
- **Fase 6:** Scheduled runs reales (cron), notificaciones email, Slack MCP
- **Fase 7:** Multi-agent, comparación histórica de runs, export PDF, API pública CI/CD

Roadmap detallado con estado de cada item: `memory/roadmap.md`

---

## Protocolo multi-tool (Claude Code ↔ ChatGPT desktop)

Este proyecto alterna entre dos agentes de código:
- **Claude Code** (Anthropic) — lee `CLAUDE.md` automáticamente
- **ChatGPT desktop** (OpenAI) — lee `AGENTS.md` automáticamente

### Archivos de contexto por tool
| Tool | Archivo primario | Bridge universal |
|---|---|---|
| Claude Code | `CLAUDE.md` (este archivo) | `HANDOFF.md` |
| ChatGPT desktop / Codex | `AGENTS.md` | `HANDOFF.md` |

### HANDOFF.md — el puente entre tools
`HANDOFF.md` es la fuente de verdad del estado actual. Se actualiza antes de cada cambio de herramienta.

**Antes de hacer /clear o cambiar a ChatGPT, siempre:**
1. Actualizar `HANDOFF.md` (qué se hizo, qué sigue, decisiones tomadas)
2. Commit + push a GitHub
3. Entonces hacer /clear o cerrar Claude Code

**Al abrir ChatGPT desktop en este proyecto:**
> ChatGPT leerá `AGENTS.md` automáticamente. Si necesita más contexto, señalarle `HANDOFF.md`.

**Al volver a Claude Code:**
> Leer `HANDOFF.md` para ver qué hizo ChatGPT en la sesión anterior.

### Sin interferencia entre tools
- Claude Code guarda memoria en `.claude/projects/.../memory/` — ChatGPT nunca toca esa carpeta
- `AGENTS.md` y `HANDOFF.md` son los únicos archivos que ambos tools leen y pueden modificar
- Git es el árbitro de conflictos — siempre commit antes de cambiar de tool

---

## Inicio de sesión — resumen rápido

**Al iniciar cada sesión nueva, muestra este bloque al usuario:**

```
📍 Hunter QA — Estado del proyecto
Fase actual: FASE 3 — Browser Tools Avanzados
Última sesión: [fecha de memory/roadmap.md]

✅ Completado recientemente:
- Módulo Glosario (/glosario) con 3 tabs
- Fix robots.txt: fetch_url ahora lee text/plain y XML
- Fix analyze_html: display corregido en activity log

🔜 Próximo a implementar:
- browserConsoleErrors() en browser.ts
- browserNetworkErrors() en browser.ts
- browserTestClick() en browser.ts
- Conectar como herramientas del agente (tools.ts)

💰 Costo estimado full audit: ~$0.20-0.25/run
📁 Roadmap completo: memory/roadmap.md
```
