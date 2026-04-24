# Hunter QA — Estado de Handoff

> Este archivo se actualiza SIEMPRE antes de cambiar de herramienta (Claude Code → ChatGPT desktop, o viceversa).
> Es la fuente de verdad del estado actual del proyecto para cualquier IA.
> Claude Code lee: CLAUDE.md | ChatGPT desktop lee: AGENTS.md | Ambos leen: este archivo.

---

## Última actualización
- **Fecha**: 2026-04-24
- **Tool saliente**: Claude Code
- **Tool entrante**: —
- **Quién actualizó**: Claude Sonnet 4.6

---

## Fase actual del proyecto
**FASE 3 — Browser Tools Avanzados**

Las fases 1 y 2 están completas. El roadmap completo está en `memory/roadmap.md`.

---

## Último commit
```
d4b34ee — docs: roadmap detallado + resumen de sesión en CLAUDE.md
8a8b54e — feat: módulo glosario + fix fetch_url robots.txt + fix analyze_html display
eb42b81 — Merge branch — domData en browser_fetch + agente SEO calibrado
```
Branch: `master` — en sync con origin.

---

## Qué se hizo en la última sesión
1. **Módulo Glosario** (`app/glosario/page.tsx`) — nueva página en sidebar con documentación del agente: 5 tipos de análisis, 7 herramientas, motor/loop/scoring
2. **Fix fetch_url** (`lib/agent/tools.ts`) — ahora lee `text/plain` (robots.txt) y XML (sitemap). Antes retornaba `bodyLength: 0` y el agente reportaba archivo vacío falsamente
3. **Fix analyze_html display** (`lib/agent/qa-agent.ts`) — el activity log ya no muestra `h1Count: 0` confuso. Muestra links extraídos
4. **Roadmap completo** creado en `memory/roadmap.md`

---

## Próximo a implementar (FASE 3)
En orden de prioridad:

1. **`browserConsoleErrors(url)`** en `lib/agent/browser.ts`
   - Captura errores de consola JS durante el render
   - Retorna solo errores (no warnings) como array compacto
   - Conectar como nueva tool `check_console_errors` en `lib/agent/tools.ts`

2. **`browserNetworkErrors(url)`** en `lib/agent/browser.ts`
   - Detecta requests fallidos: assets 404, APIs rotas, timeouts
   - Retorna lista de URLs que fallaron con status code
   - Conectar como nueva tool `check_network_errors` en `lib/agent/tools.ts`

3. **`browserTestClick(url, selector)`** en `lib/agent/browser.ts`
   - Clickea un elemento y verifica que la navegación fue exitosa
   - Retorna: ok (boolean), URL destino, tiempo de respuesta
   - Conectar como nueva tool `test_element_click` en `lib/agent/tools.ts`

4. Actualizar `system-prompt.ts` para incluir las 3 tools nuevas con instrucciones de cuándo usarlas

---

## Decisiones técnicas activas (NO revertir sin consultar)

| Decisión | Detalle |
|---|---|
| Playwright como librería directa | No usar MCP ni CLI de Playwright para el agente. Expandir `browser.ts` |
| domData como fuente SEO | `browser_fetch.domData` es la fuente autoritativa para H1, meta tags, OG. No `analyze_html` |
| analyze_html solo para links | Solo se llama para extraer URLs de navegación, no para checks SEO |
| fetch_url lee text/plain y XML | robots.txt y sitemap se leen por contenido, no solo por HTML |
| Sin autenticación aún | Auth es Fase 4. No agregar NextAuth todavía |
| Dual-mode store | `lib/store.ts` maneja JSON (dev) y Supabase (prod). No romper este patrón |

---

## Archivos clave del proyecto

| Archivo | Rol |
|---|---|
| `lib/agent/qa-agent.ts` | Loop Messages API, máx 15 iter, tool_use |
| `lib/agent/tools.ts` | 7 herramientas del agente + ejecutores |
| `lib/agent/browser.ts` | Playwright singleton, browserFetch, browserScreenshot |
| `lib/agent/system-prompt.ts` | System prompt del agente, modos por analysisType |
| `lib/types.ts` | Tipos TypeScript: QARun, QAReport, Domain, StreamEvent... |
| `lib/store.ts` | Dual-mode storage (JSON / Supabase) |
| `app/api/qa/stream/route.ts` | SSE endpoint — ejecuta el agente |
| `app/glosario/page.tsx` | Glosario del agente (nuevo) |

---

## Stack
- Next.js 15 App Router, TypeScript strict, Tailwind 3.4
- @anthropic-ai/sdk (Messages API)
- Playwright 1.x (Chromium headless, singleton)
- Storage: JSON en `/data` (dev) / Supabase (prod con SUPABASE_URL)
- Modelo: `claude-sonnet-4-6` (configurable via CLAUDE_MODEL)
- Dev: `npm run dev` → http://localhost:3000

---

## Variables de entorno necesarias
```bash
ANTHROPIC_API_KEY=sk-ant-...
CLAUDE_MODEL=claude-sonnet-4-6
# Opcionales para Supabase:
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
```

---

## Convenciones que NO romper
- TypeScript strict — no usar `any`
- Sin comentarios innecesarios
- `lib/supabase.ts` es server-side only — nunca importar en client components
- Toda operación de datos pasa por las funciones exportadas de `lib/store.ts`
- Sin autenticación hasta Fase 4
