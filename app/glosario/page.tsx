"use client";

import { useState } from "react";
import AppSidebar from "@/app/components/AppSidebar";

type Tab = "analisis" | "herramientas" | "motor";

const TABS: { id: Tab; label: string }[] = [
  { id: "analisis", label: "Tipos de Analisis" },
  { id: "herramientas", label: "Herramientas" },
  { id: "motor", label: "Motor del Agente" },
];

interface ToolBadge {
  name: string;
  color: string;
}

function Badge({ name, color }: ToolBadge) {
  return (
    <span className={`f-mono text-[10px] px-1.5 py-0.5 rounded border font-medium ${color}`}>
      {name}
    </span>
  );
}

function ToolTag({ name }: { name: string }) {
  const colors: Record<string, string> = {
    fetch_url: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    check_links: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    analyze_html: "bg-violet-500/10 text-violet-400 border-violet-500/20",
    measure_performance: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    browser_fetch: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    browser_screenshot: "bg-pink-500/10 text-pink-400 border-pink-500/20",
    generate_report: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
  };
  return <Badge name={name} color={colors[name] ?? "bg-zinc-500/10 text-zinc-400 border-zinc-500/20"} />;
}

function SeverityDot({ level }: { level: string }) {
  const colors: Record<string, string> = {
    critical: "bg-red-500",
    high: "bg-orange-500",
    medium: "bg-yellow-500",
    low: "bg-zinc-500",
  };
  return (
    <span className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${colors[level] ?? "bg-zinc-500"}`} />
      <span className="f-mono text-xs text-zinc-300 capitalize">{level}</span>
    </span>
  );
}

export default function GlosarioPage() {
  const [tab, setTab] = useState<Tab>("analisis");

  return (
    <AppSidebar>
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <div className="max-w-4xl mx-auto px-6 py-10">
          {/* Header */}
          <div className="mb-8">
            <h1 className="f-brico text-2xl font-bold text-white mb-2">Glosario del Agente</h1>
            <p className="text-sm text-zinc-400">
              Referencia completa de cómo opera el agente QA: tipos de análisis, herramientas conectadas y mecánica de ejecución.
            </p>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-8 bg-zinc-900 rounded-lg p-1 border border-zinc-800 w-fit">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-md text-sm transition-colors ${
                  tab === t.id
                    ? "bg-zinc-800 text-white f-brico font-semibold"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "analisis" && <AnalisisTab />}
          {tab === "herramientas" && <HerramientasTab />}
          {tab === "motor" && <MotorTab />}
        </div>
      </div>
    </AppSidebar>
  );
}

/* ─── Tipos de Análisis ──────────────────────────────────────────────────── */

function AnalisisTab() {
  return (
    <div className="space-y-6">
      {/* Smoke */}
      <AnalysisCard
        title="Smoke Test"
        type="smoke"
        maxCalls={4}
        description="Verificación rápida de disponibilidad. Responde la pregunta: ¿el sitio está vivo y responde?"
        tools={["fetch_url", "generate_report"]}
        steps={[
          "Hace fetch_url a la URL principal",
          "Verifica HTTP status (si >= 400 → fallo crítico)",
          "Detecta timeout o sitio inaccesible",
          "Genera reporte con resultado básico",
        ]}
        checks={[
          "HTTP status code (200, 301, 404, 500...)",
          "Tiempo de respuesta del servidor",
          "Redirecciones (de HTTP a HTTPS, www, etc.)",
          "Errores de conexión o timeout",
        ]}
        useCases="Monitoreo diario, verificación post-deploy, primera validación antes de un análisis profundo."
      />

      {/* SEO */}
      <AnalysisCard
        title="SEO Profundo"
        type="seo"
        maxCalls={6}
        description="Análisis exhaustivo de factores on-page que afectan el posicionamiento orgánico en buscadores."
        tools={["fetch_url", "browser_fetch", "analyze_html", "measure_performance", "check_links", "generate_report"]}
        steps={[
          "fetch_url — smoke test + obtener HTML estático",
          "browser_fetch — renderizar con Chromium para obtener domData (H1, meta tags, OG, structured data del DOM en vivo)",
          "Usa domData como fuente definitiva para todos los checks SEO",
          "analyze_html — solo para extraer links de navegación",
          "measure_performance — timing básico del servidor",
          "check_links — verificar links de navegación extraídos",
          "generate_report — reporte final",
        ]}
        checks={[
          "Title tag (existencia, longitud óptima 50-60 chars)",
          "Meta description (existencia, longitud 120-160 chars)",
          "Estructura H1 (cantidad, contenido, unicidad)",
          "H2-H6 (jerarquía semántica)",
          "Open Graph tags (og:title, og:description, og:image)",
          "Schema.org / JSON-LD (datos estructurados)",
          "Canonical URL",
          "Viewport meta tag",
          "Atributo lang en <html>",
          "Imágenes sin alt text",
          "SPA sin SSR (si Googlebot recibe página vacía)",
          "Indexabilidad general",
        ]}
        useCases="Auditoría SEO antes de lanzamiento, revisión post-migración, benchmark contra competidores."
        highlight="browser_fetch retorna un objeto domData extraído directamente del DOM en vivo del navegador. Esto es crucial para sitios SPA/React/Next.js donde el HTML estático puede estar vacío. domData nunca se trunca y es la fuente autoritativa para checks SEO."
      />

      {/* Performance */}
      <AnalysisCard
        title="Rendimiento"
        type="performance"
        maxCalls={4}
        description="Mide tiempos de respuesta del servidor y estima el impacto en la experiencia del usuario y Core Web Vitals."
        tools={["fetch_url", "browser_fetch", "measure_performance", "analyze_html", "generate_report"]}
        steps={[
          "Smoke test con fetch_url",
          "Si es SPA → browser_fetch para renderizar JavaScript",
          "measure_performance — 2 muestras de timing con HEAD requests",
          "analyze_html — busca problemas de peso (JS/CSS files)",
          "generate_report — reporte con métricas",
        ]}
        checks={[
          "TTFB (Time To First Byte) — promedio de 2 muestras",
          "Tiempo de respuesta mínimo y máximo",
          "Rating automático: good (<1s), needs-improvement (1-3s), poor (>3s)",
          "Cantidad de archivos JS y CSS cargados",
          "Detección de SPA que requiere renderizado client-side",
          "Headers de cache-control",
          "Compresión del servidor",
        ]}
        useCases="Diagnóstico de lentitud, validación de optimizaciones, establecer baseline de performance."
        highlight="El rating se traduce automáticamente a impacto de negocio: >3s → ~40% de abandono, >5s → impacto severo en conversión."
      />

      {/* Functional */}
      <AnalysisCard
        title="Test Funcional"
        type="functional"
        maxCalls={6}
        description="Verifica que los links de navegación, CTAs y elementos interactivos funcionen correctamente."
        tools={["fetch_url", "browser_fetch", "check_links", "generate_report"]}
        steps={[
          "Smoke test con fetch_url",
          "Si es SPA → browser_fetch para obtener links reales del DOM renderizado",
          "Extrae links de navegación principal, CTAs y footer",
          "Verifica hasta 10 links en paralelo con check_links (HEAD requests)",
          "Para links que dan 404, re-verifica con browser para detectar rutas SPA",
          "generate_report — reporte con links rotos y problemas funcionales",
        ]}
        checks={[
          "Links de navegación principal (status HTTP de cada uno)",
          "CTAs (Call To Action) — botones y links importantes",
          "Links del footer",
          "Detección de 404s reales vs rutas SPA",
          "Redirecciones inesperadas",
          "Links que dan timeout",
        ]}
        useCases="Verificación post-deploy, auditoría de navegación, detección de links muertos después de una migración."
        highlight="check_links usa HEAD requests para ser rápido. Si un link da 404, automáticamente lo re-verifica con un browser real (Chromium) para detectar rutas SPA que funcionan por client-side routing."
      />

      {/* Full Audit */}
      <AnalysisCard
        title="Auditoría Completa"
        type="full_audit"
        maxCalls={12}
        description="Análisis integral que combina todos los módulos: smoke, SEO, rendimiento, links y accesibilidad básica."
        tools={["fetch_url", "browser_fetch", "analyze_html", "measure_performance", "check_links", "browser_screenshot", "generate_report"]}
        steps={[
          "Smoke test con fetch_url — verificar disponibilidad",
          "Si es SPA → browser_fetch para renderizar JavaScript y obtener domData",
          "analyze_html — análisis completo del HTML (SEO, estructura, links)",
          "measure_performance — métricas de timing",
          "check_links — verificar links clave de navegación",
          "browser_screenshot — captura visual (opcional, modo visual)",
          "generate_report — reporte consolidado con todos los hallazgos",
        ]}
        checks={[
          "Todo lo del Smoke Test",
          "Todo lo del SEO Profundo",
          "Todo lo de Rendimiento",
          "Todo lo del Test Funcional",
          "Accesibilidad básica (alt text, viewport, lang)",
          "Security headers (HSTS, CSP, X-Frame-Options)",
        ]}
        useCases="Primera auditoría de un sitio nuevo, revisión mensual completa, preparación para lanzamiento."
      />
    </div>
  );
}

function AnalysisCard({
  title,
  type,
  maxCalls,
  description,
  tools,
  steps,
  checks,
  useCases,
  highlight,
}: {
  title: string;
  type: string;
  maxCalls: number;
  description: string;
  tools: string[];
  steps: string[];
  checks: string[];
  useCases: string;
  highlight?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-zinc-800 rounded-xl bg-zinc-900/50 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-800/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <h3 className="f-brico font-semibold text-white">{title}</h3>
            <span className="f-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
              {type}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="f-mono text-[10px] text-zinc-500">max {maxCalls} calls</span>
          <svg
            className={`w-4 h-4 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-zinc-800 pt-4">
          <p className="text-sm text-zinc-300">{description}</p>

          {/* Tools */}
          <div>
            <div className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Herramientas utilizadas</div>
            <div className="flex flex-wrap gap-1.5">
              {tools.map((t) => <ToolTag key={t} name={t} />)}
            </div>
          </div>

          {/* Steps */}
          <div>
            <div className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Protocolo de ejecución</div>
            <ol className="space-y-1.5">
              {steps.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-zinc-300">
                  <span className="f-mono text-[10px] text-zinc-600 mt-0.5 flex-shrink-0 w-4 text-right">{i + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Checks */}
          <div>
            <div className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Qué verifica</div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-1">
              {checks.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-zinc-400">
                  <span className="text-emerald-500 mt-0.5 flex-shrink-0">&#10003;</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Highlight */}
          {highlight && (
            <div className="bg-blue-500/5 border border-blue-500/15 rounded-lg px-4 py-3">
              <p className="text-xs text-blue-300">{highlight}</p>
            </div>
          )}

          {/* Use cases */}
          <div>
            <div className="text-xs text-zinc-500 mb-1 uppercase tracking-wider">Cuándo usar</div>
            <p className="text-sm text-zinc-400">{useCases}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Herramientas ───────────────────────────────────────────────────────── */

function HerramientasTab() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-400 mb-6">
        El agente tiene 7 herramientas conectadas. Cada una hace exactamente una cosa y retorna datos estructurados que el agente interpreta.
      </p>

      <ToolCard
        name="fetch_url"
        category="HTTP"
        color="bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
        description="Hace un request HTTP GET a la URL y retorna el resultado sin ejecutar JavaScript. Lee HTML, text/plain (robots.txt) y XML (sitemap.xml)."
        params={[
          { name: "url", type: "string", required: true, desc: "URL completa (incluir https://)" },
          { name: "timeout_ms", type: "number", required: false, desc: "Timeout en milisegundos (default: 10000)" },
        ]}
        returns={[
          "HTTP status code y status text",
          "Tiempo de respuesta en ms",
          "URL final (después de redirects)",
          "Si hubo redirect (boolean)",
          "Si usa HTTPS (boolean)",
          "Content-Type del response",
          "Body completo: HTML, text/plain o XML (truncado a 60K chars)",
          "Security headers (HSTS, CSP, X-Frame-Options, X-XSS-Protection, X-Content-Type-Options)",
          "Cache-Control header",
          "Server header",
        ]}
        details="Usa un User-Agent personalizado (HunterQA/1.0). No ejecuta JavaScript — para sitios SPA/React, el HTML retornado puede estar vacío o ser solo un shell. En esos casos, usar browser_fetch. Soporta robots.txt (text/plain) y sitemap.xml (application/xml), retornando su contenido completo."
      />

      <ToolCard
        name="browser_fetch"
        category="Browser"
        color="bg-blue-500/10 text-blue-400 border-blue-500/20"
        description="Abre la URL en un Chromium real headless, ejecuta JavaScript, espera a que la página cargue y retorna el HTML renderizado + datos semánticos del DOM."
        params={[
          { name: "url", type: "string", required: true, desc: "URL completa" },
          { name: "wait_for", type: "enum", required: false, desc: "Cuándo considerar la página cargada: load | networkidle | domcontentloaded (default: networkidle)" },
        ]}
        returns={[
          "HTML renderizado completo (truncado a 80K chars)",
          "Title de la página",
          "Longitud del texto visible renderizado",
          "hasJSContent — si hay >200 chars de contenido generado por JS",
          "HTTP status code",
          "Tiempo de renderizado en ms",
          "domData — objeto con datos semánticos extraídos del DOM en vivo",
        ]}
        details="Usa Playwright con Chromium en modo headless. Instancia singleton reutilizable. Viewport: 1280x800. Headers de Accept-Language en español. El domData se extrae directamente del DOM antes de cualquier truncamiento, por lo que siempre es preciso."
      />

      <ToolCard
        name="browser_screenshot"
        category="Browser"
        color="bg-pink-500/10 text-pink-400 border-pink-500/20"
        description="Toma una captura de pantalla de la URL usando Chromium real. Retorna la imagen en base64."
        params={[
          { name: "url", type: "string", required: true, desc: "URL completa" },
          { name: "viewport", type: "object", required: false, desc: "Tamaño del viewport: { width, height } (default: 1280x800)" },
        ]}
        returns={[
          "Screenshot en JPEG base64 (quality: 80)",
          "Dimensiones del viewport",
          "Tiempo de captura en ms",
        ]}
        details="Captura solo el viewport visible (no full-page). Útil para verificar layout, imágenes rotas o problemas de renderizado visual."
      />

      <ToolCard
        name="check_links"
        category="HTTP"
        color="bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
        description="Verifica múltiples URLs en paralelo con requests HEAD. Si un link da 404, lo re-verifica con browser real para detectar rutas SPA."
        params={[
          { name: "urls", type: "string[]", required: true, desc: "Lista de URLs absolutas (máximo 10)" },
        ]}
        returns={[
          "Por cada URL: status code, ok (boolean), tiempo de respuesta, URL final",
          "Si HEAD retorna 405, hace fallback a GET",
          "Si detecta 404, re-verifica con Chromium para descartar ruta SPA",
        ]}
        details="Limitado a 10 URLs por llamada. Timeout de 6 segundos por URL. User-Agent: HunterQA/1.0. La re-verificación con browser evita falsos positivos en sitios con client-side routing."
      />

      <ToolCard
        name="analyze_html"
        category="Parsing"
        color="bg-violet-500/10 text-violet-400 border-violet-500/20"
        description="Extrae datos estructurados del HTML usando regex puro (sin parser DOM). Retorna facts crudos que el agente interpreta."
        params={[
          { name: "html", type: "string", required: true, desc: "Contenido HTML a analizar" },
          { name: "url", type: "string", required: true, desc: "URL fuente (para resolver links relativos)" },
        ]}
        returns={[
          "SEO: title, titleLength, metaDescription, metaDescriptionLength, h1Count, h1Texts, hasViewport, hasOpenGraph, hasStructuredData, isHttps",
          "Content: imageCount, imagesWithoutAlt, formCount, jsFiles, cssFiles",
          "Links: hasta 20 links extraídos (absolutos y relativos resueltos)",
          "isLikelyUnrenderedSPA: flag si parece un shell SPA sin renderizar",
        ]}
        details="Usa regex, no un parser DOM. Esto lo hace rápido pero puede fallar con HTML muy malformado. Para datos SEO precisos en sitios SPA, preferir el domData de browser_fetch."
      />

      <ToolCard
        name="measure_performance"
        category="Performance"
        color="bg-amber-500/10 text-amber-400 border-amber-500/20"
        description="Mide el tiempo de respuesta del servidor tomando 2 muestras con requests HEAD. No mide rendering ni Core Web Vitals reales."
        params={[
          { name: "url", type: "string", required: true, desc: "URL a medir" },
        ]}
        returns={[
          "Promedio de response time en ms",
          "Mínimo y máximo de las muestras",
          "Array de muestras individuales",
          "Rating: good (<1s), needs-improvement (1-3s), poor (>3s)",
          "Interpretación en texto legible",
        ]}
        details="Usa HEAD requests con cache: no-store para evitar caché. Pausa 100ms entre muestras. No simula carga real del navegador — mide TTFB del servidor solamente."
      />

      <ToolCard
        name="generate_report"
        category="Output"
        color="bg-zinc-500/10 text-zinc-400 border-zinc-500/20"
        description="Genera el reporte final estructurado. Siempre es la última herramienta que el agente llama. Termina el loop de ejecución."
        params={[
          { name: "report", type: "object", required: true, desc: "Objeto QAReport completo con summary, issues, performance, passedChecks, recommendations" },
        ]}
        returns={[
          "{ success: true } — el reporte se extrae del input, no del output",
        ]}
        details="El agente construye el reporte como input de esta herramienta. Incluye: score (0-100), status (pass/warning/fail), issues con severidad y impacto de negocio, checks que pasaron, métricas de performance, y top 3 recomendaciones."
      />

      {/* domData detail */}
      <div className="border border-blue-500/15 rounded-xl bg-blue-500/5 p-5 mt-6">
        <h4 className="f-brico font-semibold text-blue-300 mb-3">domData — Datos Semánticos del DOM</h4>
        <p className="text-xs text-blue-300/70 mb-4">
          Extraídos por browser_fetch directamente del DOM renderizado en Chromium. Fuente autoritativa para checks SEO.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {[
            { field: "h1Texts", desc: "Textos de todos los H1 encontrados" },
            { field: "h1Count", desc: "Cantidad de tags H1" },
            { field: "h2Count", desc: "Cantidad de tags H2" },
            { field: "metaDescription", desc: "Contenido del meta description" },
            { field: "hasOpenGraph", desc: "Si tiene meta tags og:*" },
            { field: "hasStructuredData", desc: "Si tiene JSON-LD / Schema.org" },
            { field: "hasViewport", desc: "Si tiene meta viewport" },
            { field: "imageCount", desc: "Total de imágenes en la página" },
            { field: "imagesWithoutAlt", desc: "Imágenes sin atributo alt" },
            { field: "canonicalUrl", desc: "URL canonical declarada" },
            { field: "langAttribute", desc: "Atributo lang del <html>" },
          ].map((item) => (
            <div key={item.field} className="flex items-start gap-2">
              <span className="f-mono text-[11px] text-blue-400 flex-shrink-0 mt-0.5">{item.field}</span>
              <span className="text-xs text-zinc-400">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ToolCard({
  name,
  category,
  color,
  description,
  params,
  returns,
  details,
}: {
  name: string;
  category: string;
  color: string;
  description: string;
  params: { name: string; type: string; required: boolean; desc: string }[];
  returns: string[];
  details: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-zinc-800 rounded-xl bg-zinc-900/50 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-zinc-800/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className={`f-mono text-xs px-2 py-0.5 rounded border ${color}`}>{name}</span>
          <span className="text-xs text-zinc-500">{category}</span>
        </div>
        <svg
          className={`w-4 h-4 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-zinc-800 pt-4">
          <p className="text-sm text-zinc-300">{description}</p>

          {/* Params */}
          <div>
            <div className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Parámetros</div>
            <div className="space-y-2">
              {params.map((p) => (
                <div key={p.name} className="flex items-start gap-2">
                  <span className="f-mono text-[11px] text-zinc-300 flex-shrink-0 mt-0.5">{p.name}</span>
                  <span className="f-mono text-[10px] text-zinc-600 mt-0.5">{p.type}</span>
                  {p.required && <span className="f-mono text-[9px] text-red-400/60 mt-0.5">req</span>}
                  <span className="text-xs text-zinc-500">{p.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Returns */}
          <div>
            <div className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Retorna</div>
            <ul className="space-y-1">
              {returns.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-zinc-400">
                  <span className="text-zinc-600 mt-0.5 flex-shrink-0">&rarr;</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Details */}
          <div className="bg-zinc-800/50 rounded-lg px-4 py-3">
            <p className="text-xs text-zinc-400">{details}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Motor del Agente ───────────────────────────────────────────────────── */

function MotorTab() {
  return (
    <div className="space-y-6">
      {/* Architecture */}
      <Section title="Arquitectura">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <InfoCard
            label="LLM"
            value="Claude Sonnet 4.6"
            detail="Modelo configurable via CLAUDE_MODEL"
          />
          <InfoCard
            label="SDK"
            value="@anthropic-ai/sdk"
            detail="Messages API con tool_use"
          />
          <InfoCard
            label="Browser"
            value="Playwright Chromium"
            detail="Headless, singleton reutilizable"
          />
        </div>
      </Section>

      {/* Loop */}
      <Section title="Loop de Ejecución">
        <div className="space-y-3">
          <p className="text-sm text-zinc-300">
            El agente usa un loop de <span className="f-mono text-blue-400">tool_use</span> de la Messages API de Anthropic. En cada iteración, Claude decide qué herramienta usar basándose en los resultados anteriores.
          </p>
          <div className="bg-zinc-800/50 rounded-lg p-4 space-y-2">
            <FlowStep n={1} text="Se envía el user message con la URL y el protocolo del tipo de análisis" />
            <FlowStep n={2} text="Claude responde con text (pensamiento) y/o tool_use (acción)" />
            <FlowStep n={3} text="Se ejecuta la herramienta y se envía el resultado de vuelta como tool_result" />
            <FlowStep n={4} text="Claude analiza el resultado y decide si necesita otra herramienta o si ya terminó" />
            <FlowStep n={5} text="Repite hasta: generate_report es llamado, stop_reason es end_turn, o se alcanzan 15 iteraciones" />
          </div>
        </div>
      </Section>

      {/* Limits */}
      <Section title="Límites y Protecciones">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <LimitCard label="Max iteraciones del loop" value="15" />
          <LimitCard label="Max tokens por respuesta" value="8,192" />
          <LimitCard label="HTML truncado (fetch)" value="60K chars" />
          <LimitCard label="HTML truncado (browser)" value="80K chars" />
          <LimitCard label="Tool result max" value="12K chars" />
          <LimitCard label="Links por check_links" value="10 max" />
          <LimitCard label="Timeout fetch_url" value="10s" />
          <LimitCard label="Timeout browser" value="20s" />
          <LimitCard label="Timeout check_links" value="6s/URL" />
          <LimitCard label="Performance samples" value="2" />
        </div>
      </Section>

      {/* Scoring */}
      <Section title="Sistema de Puntuación">
        <div className="space-y-3">
          <p className="text-sm text-zinc-300">
            Empieza en <span className="f-mono text-white">100</span> puntos. Se deducen puntos por cada issue encontrado según su severidad:
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <ScoreCard severity="critical" deduction={-20} desc="Sitio caído, funcionalidad rota" />
            <ScoreCard severity="high" deduction={-10} desc="Impacto directo al negocio hoy" />
            <ScoreCard severity="medium" deduction={-5} desc="Buenas prácticas con impacto real" />
            <ScoreCard severity="low" deduction={-2} desc="Optimizaciones opcionales" />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-3">
            <StatusCard status="pass" range="80-100" color="text-emerald-400 bg-emerald-500/10 border-emerald-500/20" />
            <StatusCard status="warning" range="60-79" color="text-yellow-400 bg-yellow-500/10 border-yellow-500/20" />
            <StatusCard status="fail" range="0-59" color="text-red-400 bg-red-500/10 border-red-500/20" />
          </div>
        </div>
      </Section>

      {/* Streaming */}
      <Section title="Streaming en Tiempo Real">
        <div className="space-y-3">
          <p className="text-sm text-zinc-300">
            Cada acción del agente se transmite al frontend en tiempo real via SSE (Server-Sent Events).
          </p>
          <div className="space-y-2">
            {[
              { event: "status", desc: "Mensajes de estado general (inicio, progreso)" },
              { event: "thinking", desc: "Pensamiento del agente (texto de Claude)" },
              { event: "tool_start", desc: "Inicio de una herramienta (nombre, descripción, preview del input)" },
              { event: "tool_result", desc: "Resultado de la herramienta (resumen, ok/error, duración)" },
              { event: "agent_stats", desc: "Estadísticas en vivo (iteraciones, tool calls, tiempo total)" },
              { event: "complete", desc: "Reporte final generado — análisis terminado" },
              { event: "error", desc: "Error durante el análisis" },
            ].map((e) => (
              <div key={e.event} className="flex items-start gap-3">
                <span className="f-mono text-[11px] text-zinc-300 flex-shrink-0 mt-0.5 w-24">{e.event}</span>
                <span className="text-xs text-zinc-500">{e.desc}</span>
              </div>
            ))}
          </div>
          <div className="bg-zinc-800/50 rounded-lg px-4 py-3 mt-2">
            <p className="text-xs text-zinc-400">
              Heartbeat cada 15 segundos para evitar timeouts en proxies y load balancers. El cliente lee chunks line-by-line buscando líneas que empiecen con <span className="f-mono text-zinc-300">data: </span>.
            </p>
          </div>
        </div>
      </Section>

      {/* Report structure */}
      <Section title="Estructura del Reporte">
        <div className="space-y-2">
          {[
            { field: "summary", desc: "Score (0-100), status (pass/warning/fail), conteo de issues críticos/warnings/passed/total" },
            { field: "issues[]", desc: "Array de issues: id, title, severity, category (functional/performance/visual/technical), description, businessImpact, suggestion, evidence" },
            { field: "performance", desc: "responseTimeMs, rating (good/needs-improvement/poor)" },
            { field: "passedChecks[]", desc: "Lista de checks que pasaron con valores específicos (ej: 'HTTPS habilitado', 'Sin links rotos')" },
            { field: "recommendations[]", desc: "Top 3 acciones concretas ordenadas por impacto" },
          ].map((f) => (
            <div key={f.field} className="flex items-start gap-3 py-2 border-b border-zinc-800/50 last:border-0">
              <span className="f-mono text-[11px] text-blue-400 flex-shrink-0 mt-0.5 w-32">{f.field}</span>
              <span className="text-xs text-zinc-400">{f.desc}</span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-zinc-800 rounded-xl bg-zinc-900/50 p-5">
      <h3 className="f-brico font-semibold text-white mb-4">{title}</h3>
      {children}
    </div>
  );
}

function InfoCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="bg-zinc-800/50 rounded-lg p-3">
      <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">{label}</div>
      <div className="f-mono text-sm text-white">{value}</div>
      <div className="text-[11px] text-zinc-500 mt-1">{detail}</div>
    </div>
  );
}

function FlowStep({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="f-mono text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
        {n}
      </span>
      <span className="text-sm text-zinc-300">{text}</span>
    </div>
  );
}

function LimitCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between bg-zinc-800/40 rounded-lg px-3 py-2">
      <span className="text-xs text-zinc-400">{label}</span>
      <span className="f-mono text-xs text-white">{value}</span>
    </div>
  );
}

function ScoreCard({ severity, deduction, desc }: { severity: string; deduction: number; desc: string }) {
  return (
    <div className="bg-zinc-800/40 rounded-lg p-3 text-center">
      <SeverityDot level={severity} />
      <div className="f-mono text-lg text-white mt-1">{deduction}</div>
      <div className="text-[10px] text-zinc-500 mt-1">{desc}</div>
    </div>
  );
}

function StatusCard({ status, range, color }: { status: string; range: string; color: string }) {
  return (
    <div className={`rounded-lg border p-3 text-center ${color}`}>
      <div className="f-mono text-sm font-semibold uppercase">{status}</div>
      <div className="f-mono text-xs mt-1 opacity-70">{range}</div>
    </div>
  );
}
