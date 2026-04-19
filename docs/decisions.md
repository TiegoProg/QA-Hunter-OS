# Architecture Decision Records — Hunter QA

Registro de decisiones técnicas clave, su contexto y rationale.

---

## ADR-001: JSON file store en lugar de base de datos

**Fecha:** 2026-04  
**Estado:** Activo (MVP)

**Contexto:** Necesitamos persistir runs de QA para el dashboard y el historial.

**Decisión:** Usar `data/runs.json` vía `lib/store.ts`. Mantener los últimos 50 runs.

**Rationale:**
- Cero dependencias externas para el MVP
- Deploy en Vercel sin configuración adicional
- Suficiente para validar el producto con primeros clientes
- La interfaz de `lib/store.ts` aísla el storage — reemplazable por PostgreSQL sin cambiar el resto del código

**Trade-offs:**
- No funciona con múltiples instancias en paralelo (Vercel serverless puede tener race conditions)
- No escala a multi-tenant
- Sin queries, filtros, ni paginación real

**Plan de migración:** Cuando llegue auth/multi-tenant (Fase 3), reemplazar por Supabase/PlanetScale manteniendo la interfaz de `lib/store.ts`.

---

## ADR-002: SSE en lugar de WebSockets para el streaming

**Fecha:** 2026-04  
**Estado:** Activo

**Contexto:** Necesitamos mostrar el progreso del agente en tiempo real.

**Decisión:** Server-Sent Events (SSE) con `ReadableStream` en Next.js API routes.

**Rationale:**
- SSE es unidireccional (servidor → cliente), que es exactamente lo que necesitamos
- Compatible con Vercel Edge sin configuración adicional
- Más simple que WebSockets: no requiere upgrade de protocolo, funciona con HTTP/1.1
- Next.js 15 App Router tiene soporte nativo via Response con ReadableStream

**Trade-offs:**
- No permite que el cliente envíe mensajes al agente durante el run
- Máximo de 6 conexiones concurrentes por dominio en HTTP/1.1 (no es problema en el MVP)

---

## ADR-003: Agente interno + Managed Agent como componentes separados

**Fecha:** 2026-04  
**Estado:** Activo

**Contexto:** El producto tiene dos superficies: la web app con SSE y el agente conversacional.

**Decisión:** Mantener el agente interno (`lib/agent/`) como el core de la web app, y el Managed Agent como producto independiente accesible desde Claude.ai.

**Rationale:**
- El agente interno tiene herramientas controladas → costo predecible (~$0.19/run)
- El Managed Agent tiene acceso a bash, Notion MCP, PDF skill → más capacidades para clientes avanzados
- Permite iterar el Managed Agent sin afectar la web app
- Los dos pueden eventualmente converger (Fase 5) cuando tengamos la arquitectura multi-agente

**Trade-offs:**
- Dos codebases de system prompt que mantener
- El agente interno no tiene acceso a bash real → simulación de checks vía Node fetch

---

## ADR-004: claude-sonnet-4-6 como modelo base

**Fecha:** 2026-04  
**Estado:** Activo

**Contexto:** Necesitamos un modelo capaz de razonar sobre QA y manejar tool_use correctamente.

**Decisión:** Usar `claude-sonnet-4-6` para ambos agentes.

**Rationale:**
- Balance costo/capacidad óptimo para QA automatizado
- Soporte completo de tool_use con múltiples herramientas en paralelo
- Adaptive thinking disponible si se necesita en el futuro
- $3/M input, $15/M output — sostenible a escala

**Trade-offs:**
- Haiku 4.5 sería más barato pero peor en razonamiento complejo
- Opus 4.7 sería más capaz pero 5x más caro en output

---

## ADR-005: Sin computer_use para QA automatizado

**Fecha:** 2026-04  
**Estado:** Activo

**Contexto:** El `agent_toolset_20260401` incluye computer_use (screenshots).

**Decisión:** No usar computer_use para smoke, functional ni performance tests. Reservar para modo visual si se implementa.

**Rationale:**
- Una sola screenshot en el contexto = ~50-100K tokens (imagen base64)
- En las primeras sesiones el agente tomó screenshots que multiplicaron el costo 4-5x
- Los checks que necesitamos (status HTTP, HTML, timing) no requieren rendering visual
- El modo visual (futuro) puede habilitarlo explícitamente con un tope de 2-3 screenshots por run

**Trade-offs:**
- No podemos detectar issues de renderizado JavaScript (elementos que aparecen con JS)
- Algunos bugs visuales requieren screenshots para confirmarse

---

## ADR-006: bash como herramienta principal de acceso HTTP

**Fecha:** 2026-04  
**Estado:** Activo

**Contexto:** `web_fetch` tiene restricciones en el sandbox de Anthropic que bloquean el acceso a muchos sitios.

**Decisión:** Usar siempre bash + curl con headers completos de Chrome para acceder al sitio bajo prueba.

**Rationale:**
- `web_fetch` retorna `url_not_allowed` para sitios con WAF (Cloudflare, Akamai)
- curl con `--compressed` + `Sec-Fetch-*` headers simula un browser real y pasa la mayoría de WAFs
- Cookie jar (`-c/-b /tmp/cookies.txt`) permite persistencia de sesión entre páginas

**El header más crítico:** `--compressed` (maneja Accept-Encoding: gzip automáticamente). Sin él, Akamai retorna 503.

**Trade-offs:**
- No maneja JS challenges (Cloudflare JS challenge requiere browser real)
- El sandbox puede estar en listas negras de IPs de WAFs — no hay solución sin proxy externo

---

## ADR-007: Límites duros de tool calls por modo

**Fecha:** 2026-04  
**Estado:** Activo

**Contexto:** Sin límites, el agente hizo 22-25 tool calls en runs de smoke simples, acumulando 60K+ tokens de contexto.

**Decisión:**
- smoke: máx 5 tool calls
- performance: máx 3 tool calls
- functional: máx 7 tool calls
- full_audit: máx 14 tool calls

**Rationale:**
- El costo crece cuadráticamente: más turns = más contexto = más cache_read tokens
- Un smoke de 5 páginas no necesita más de 5 bash calls (una por página + análisis inline)
- Los límites fuerzan al agente a ser eficiente y consolidar en lugar de explorar

**Trade-offs:**
- Algunos sitios complejos pueden necesitar más tool calls para un análisis completo
- El agente puede reportar "inconcluso" en algunos checks por el límite

---

## ADR-008: Fuente de verdad del agente en agents/webqa-agent.yaml

**Fecha:** 2026-04  
**Estado:** Activo

**Contexto:** El agente se puede editar desde la consola de Anthropic, desde Claude Code, o via API. Sin una fuente de verdad, las versiones divergen.

**Decisión:** `agents/webqa-agent.yaml` es la fuente de verdad. Todos los cambios deben actualizarse ahí y luego desplegarse con `python3 scripts/deploy-agent.py`.

**Rationale:**
- El YAML en git tiene historial, blame, diff y code review
- El script de deploy es reproducible y auditado
- El CHANGELOG.md complementa el YAML con el rationale de cada versión

**Trade-offs:**
- Requiere disciplina: no editar el agente directo desde la consola sin actualizar el YAML
- El parser YAML del script requiere PyYAML (auto-instala si no está)
