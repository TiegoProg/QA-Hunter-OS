# CHANGELOG — Hunter QA Managed Agent

Historial de versiones del agente `agent_011Ca9VZxYA7ZvXySfr9d9HR`.

---

## v9 — 2026-04-18

**Problemas resueltos:** Reportes en inglés + SPAs invisibles a curl.

### Cambios
- Añadida regla **IDIOMA OBLIGATORIO**: todos los reportes e issues en español sin excepción
- Añadida **REGLA 5 — SPAs y JavaScript rendering**: cuando curl devuelve body vacío (<500 chars), reportar issue de SEO + usar Playwright si disponible para ver el contenido renderizado
- **REGLA 4 actualizada**: Playwright MCP como tercer fallback antes de documentar bloqueo (curl → Python urllib → Playwright)
- Añadido **MCP server Playwright** (`mcp.playwright.dev/mcp`) para browser automation real con JS ejecutado

### Impacto esperado
- Reportes 100% en español
- Detección mejorada en sitios SPA (React/Vue/Next.js sin SSR)
- Reducción de "inconcluso" en sitios con anti-bot: Playwright puede eludir WAFs que bloquean curl
- Análisis dual: HTML crudo (vista de bots) + renderizado (vista de usuarios)

---

## v8 — 2026-04-18

**Problema resuelto:** Bot detection y `web_fetch` restringido.

### Cambios
- Añadida sección **ACCESO A SITIOS WEB — PROTOCOLO ANTI-BLOQUEO** con:
  - Regla explícita: nunca usar `web_fetch` para el sitio bajo prueba
  - Template de curl obligatorio con 10 headers de Chrome real + `--compressed` + cookie jar (`-c/-b /tmp/cookies.txt`)
  - Flag `--compressed` que resuelve el 503 de Akamai/Cloudflare (diferencia clave: maneja gzip automáticamente)
  - Tabla de clasificación de bloqueos: redes sociales (403 = anti-bot, no roto), Zendesk/Intercom (inconcluso), 404 real (roto)
  - Fallback a Python urllib si curl sigue bloqueado
  - Máx 2 intentos por URL bloqueada
- Patrón para **PageSpeed API via curl directo** (no web_fetch) con extractor Python de 6 métricas
- Prohibición explícita de `web_search` para datos de performance

### Costo estimado por run post-v8
- Smoke: ~$0.16
- Performance: ~$0.14
- Full audit: ~$0.26

---

## v7 — 2026-04-18

**Problema resuelto:** Consumo de 800K–976K tokens por run.

### Causa raíz identificada (via análisis de logs)
- Session 1 (976K tokens): El agente descargó 460K chars de HTML a `/tmp`, lo releyó en 5 pasadas separadas. 25 turns × 40K contexto promedio = 888K cache_read tokens.
- Session 2 (827K tokens): 3 idle periods causaron re-caché completo del contexto (171K tokens desperdiciados). 4 intentos fallidos de PageSpeed API sin fallback.

### Cambios
- Añadidas **REGLAS DE BASH** con formatos permitidos y lista de PROHIBIDOS
- **Límites duros por modo:** smoke=5, perf=3, functional=7, full_audit=14 tool calls
- Prohibición de HTML multi-pasada: una sola descarga, procesar y descartar
- Prohibición de `curl -v` (verbose TLS headers llenan el contexto)
- Output máx 30 líneas por tool call
- Fallback inmediato si servicio externo falla (no reintentar)
- Clasificación correcta de 403 en redes sociales (no son links rotos)
- Link check: máx 10 URLs, solo imprimir problemáticos

### Reducción de costo
- De $0.88–$1.36 → ~$0.14–$0.26 por run (estimado ~80% menos)

---

## v6 — 2026-04-17 (intermedia, sobrescrita)

Prueba de actualización via API. System prompt = "test". Descartada.

---

## v1–v5 — 2026-04-17

Setup inicial del agente via Anthropic Console / CLI.

### Configuración base
- Modelo: claude-sonnet-4-6 (speed: standard)
- MCP: Notion (https://mcp.notion.com/mcp)
- Tools: agent_toolset_20260401 (bash, web_fetch, web_search, computer_use)
- Skills: PDF (anthropic, latest)
- Flujo: determinar modo → elaborar test plan → confirmar con usuario → ejecutar → reportar en Notion

### Problemas identificados en producción
- `web_fetch` retorna `url_not_allowed` / `url_not_accessible` para sitios bajo prueba
- `curl` sin headers de browser retorna 503 (Cloudflare/Akamai)
- Sin límites de tool calls → runs de 22-25 turns → 800K-976K tokens → $0.88-$1.36/run
- Reintentos de APIs bloqueadas (PageSpeed 4×) sin fallback
- HTML de 460K chars descargado y releído múltiples veces
- `curl -v` verbose acumulando output de TLS handshake en contexto
