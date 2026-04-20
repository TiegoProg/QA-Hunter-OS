import Link from "next/link";
import RotatingWord from "./components/RotatingWord";

const FEATURES = [
  {
    icon: (
      <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
    title: "Análisis HTML & SEO",
    desc: "Meta tags, H1, Open Graph y datos estructurados. Todo lo que Google usa para rankear tu sitio.",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
    title: "Performance real",
    desc: "Tiempo de respuesta, TTFB y rating de velocidad, traducido a impacto directo en conversiones.",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
    title: "Detección de SPAs",
    desc: "Renderiza React, Vue y Angular con Chrome real. Ve lo que ve el usuario, no el HTML vacío.",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
      </svg>
    ),
    title: "Verificación de links",
    desc: "Detecta 404s en navegación, CTAs y footer antes de que tus usuarios los encuentren.",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
    title: "Screenshot visual",
    desc: "Captura de pantalla en cada análisis para confirmar que el layout no está roto.",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    title: "Impacto de negocio",
    desc: "Cada issue técnico traducido a ingresos perdidos, caída de conversión y riesgo legal.",
  },
];

const STEPS = [
  { n: "01", title: "Ingresas la URL", desc: "Pega la URL de tu sitio. El agente inicia el análisis en segundos." },
  { n: "02", title: "El agente analiza", desc: "Claude usa browser real, fetch, análisis HTML y verificación de links en paralelo." },
  { n: "03", title: "Recibes el reporte", desc: "Score 0–100, issues por severidad y recomendaciones con impacto de negocio." },
];

const PLANS = [
  {
    name: "Starter", price: "$29", highlight: false,
    features: ["1 dominio", "30 análisis/mes", "Reporte básico", "Email alerts"],
  },
  {
    name: "Pro", price: "$79", highlight: true,
    features: ["5 dominios", "200 análisis/mes", "Reportes completos", "Slack + Drive", "Soporte prioritario"],
  },
  {
    name: "Business", price: "$199", highlight: false,
    features: ["15 dominios", "600 análisis/mes", "Todas las integraciones", "Acceso de equipo", "SLA"],
  },
];

const DOT_BG = {
  backgroundImage: [
    "radial-gradient(ellipse at 55% 0%, rgba(59,130,246,0.09) 0%, transparent 52%)",
    "radial-gradient(circle, rgba(63,63,70,0.3) 1px, transparent 1px)",
  ].join(", "),
  backgroundSize: "100% 100%, 28px 28px",
} as const;

export default function LandingPage() {
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=Instrument+Serif:ital@1&family=JetBrains+Mono:wght@400;500&display=swap');

        .f-brico  { font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
        .f-serif  { font-family: 'Instrument Serif', Georgia, serif; }
        .f-mono   { font-family: 'JetBrains Mono', 'Fira Code', ui-monospace, monospace; }

        .acc {
          background: linear-gradient(120deg, #60a5fa 10%, #a78bfa 90%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        @keyframes scan-y { 0% { transform:translateY(-100%); } 100% { transform:translateY(140vh); } }
        .scan-line {
          animation: scan-y 7s linear infinite;
          background: linear-gradient(to bottom, transparent, rgba(59,130,246,0.04) 50%, transparent);
          height: 200px;
          position: absolute; left:0; right:0; top:0;
          pointer-events: none;
        }

        @keyframes fade-up {
          from { opacity:0; transform:translateY(14px); }
          to   { opacity:1; transform:translateY(0);    }
        }
        .au-1 { animation: fade-up .6s 0.00s ease both; }
        .au-2 { animation: fade-up .6s 0.10s ease both; }
        .au-3 { animation: fade-up .6s 0.20s ease both; }
        .au-4 { animation: fade-up .6s 0.32s ease both; }

        .feat-cell { transition: background .15s ease; }
        .feat-cell:hover { background: rgba(24,24,27,0.95); }

        .pro-glow {
          box-shadow:
            0 0 0 1px rgba(59,130,246,.4),
            0 0 40px rgba(59,130,246,.1),
            0 20px 50px rgba(0,0,0,.5);
        }

        .cta-mesh {
          background-image:
            radial-gradient(ellipse at 15% 60%, rgba(59,130,246,.07) 0%, transparent 55%),
            radial-gradient(ellipse at 85% 40%, rgba(139,92,246,.05) 0%, transparent 55%),
            radial-gradient(circle, rgba(63,63,70,.25) 1px, transparent 1px);
          background-size: 100% 100%, 100% 100%, 24px 24px;
        }
      `}</style>

      {/* ── Top nav ── */}
      <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2 group">
            <div className="w-7 h-7 rounded-md bg-blue-500 flex items-center justify-center text-black font-bold text-sm">
              H
            </div>
            <span className="f-brico font-semibold text-zinc-100 group-hover:text-white transition-colors">
              Hunter QA
            </span>
          </a>
          <nav className="flex items-center gap-6">
            <a href="/#como-funciona" className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors">
              Producto
            </a>
            <a href="/#pricing" className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors">
              Precios
            </a>
            <a href="/dashboard" className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors">
              Mi Panel
            </a>
            <a
              href="/dashboard"
              className="text-sm px-3 py-1.5 rounded-md bg-blue-500 hover:bg-blue-400 text-black font-medium transition-colors"
            >
              Empezar
            </a>
          </nav>
        </div>
      </header>

      <div>
        {/* ── Hero ── */}
        <section className="relative overflow-hidden" style={DOT_BG}>
          <div className="scan-line" aria-hidden="true" />

          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 lg:py-28 relative">
            <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
              <div className="min-w-0">
                <div className="au-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 mb-8">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                  <span className="f-mono text-[11px] text-blue-400">claude-sonnet-4-6</span>
                  <span className="w-px h-3 bg-zinc-700 mx-0.5" />
                  <span className="f-mono text-[11px] text-zinc-500">Anthropic</span>
                </div>

                <h1 className="au-2 f-brico text-4xl sm:text-[2.75rem] font-bold text-white leading-[1.1] tracking-tight mb-5">
                  Deja de perder <RotatingWord />
                  <br />
                  <span className="text-zinc-300">por bugs que nadie vio.</span>
                </h1>

                <p className="au-3 text-zinc-400 text-base leading-relaxed mb-8 max-w-[400px]">
                  Hunter QA analiza tu sitio en menos de 2 minutos — rendimiento, SEO,
                  accesibilidad y links rotos — antes de que te cuesten clientes.
                </p>

                <div className="au-4 flex items-center gap-3 flex-wrap mb-9">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-black font-semibold text-sm transition-all hover:shadow-lg hover:shadow-blue-500/20 hover:-translate-y-0.5"
                  >
                    Empieza gratis
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </Link>
                  <a
                    href="#como-funciona"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white text-sm font-medium transition-all"
                  >
                    Cómo funciona
                  </a>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {["--http-ssl", "--seo", "--performance", "--spa-detect", "--screenshots", "--link-check"].map((f) => (
                    <span key={f} className="f-mono text-[10px] text-zinc-600 bg-zinc-900 border border-zinc-800/80 px-2 py-0.5 rounded">
                      {f}
                    </span>
                  ))}
                </div>
              </div>

              <div className="au-3 relative min-w-0">
                <div
                  className="absolute inset-0 rounded-2xl pointer-events-none"
                  style={{ background: "radial-gradient(ellipse at center, rgba(59,130,246,0.11) 0%, transparent 65%)", transform: "scale(1.12)" }}
                  aria-hidden="true"
                />
                <div className="relative rounded-xl border border-zinc-800 overflow-hidden shadow-2xl">
                  <div className="flex items-center gap-2 px-4 py-2.5 border-b border-zinc-800 bg-zinc-900/80">
                    <div className="flex gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    </div>
                    <span className="f-mono text-[11px] text-zinc-600 ml-1.5 truncate">hunter-qa — análisis</span>
                    <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                      <span className="f-mono text-[11px] text-blue-400">En vivo</span>
                    </div>
                  </div>

                  <div className="p-4 f-mono text-[11px] leading-5 space-y-0.5 bg-black/40">
                    <div className="text-zinc-600">› Iniciando análisis de brunofritsch.cl...</div>
                    <div className="text-blue-400">⟳ [fetch_url] Fetching https://brunofritsch.cl/</div>
                    <div className="text-blue-400">✓ [fetch_url] HTTP 200 OK — 191ms</div>
                    <div className="text-blue-400">⟳ [analyze_html] Analyzing HTML structure</div>
                    <div className="text-zinc-600 pl-4">brunofritsch.cl — 3672 chars HTML</div>
                    <div className="text-blue-400">✓ [analyze_html] 3 issues, 5 checks OK <span className="text-zinc-600">1ms</span></div>
                    <div className="text-blue-400">⟳ [check_links] Checking 8 links</div>
                    <div className="text-blue-400">✓ [check_links] 0 rotos, 8 OK <span className="text-zinc-600">791ms</span></div>
                    <div className="text-amber-400">⚠ SEO: Meta description ausente</div>
                    <div className="text-amber-400">⚠ Performance: LCP estimado &gt; 3s</div>
                    <div className="text-red-400">✗ Accesibilidad: 4 imágenes sin alt text</div>
                    <div className="text-blue-400 pt-1">✓ Análisis completado</div>
                  </div>

                  <div className="grid grid-cols-4 divide-x divide-zinc-800/60 border-t border-zinc-800 bg-zinc-950/60">
                    {[
                      { label: "Score",    value: "34",   color: "text-red-400" },
                      { label: "Issues",   value: "7",    color: "text-orange-400" },
                      { label: "Tests",    value: "18",   color: "text-zinc-200" },
                      { label: "Duración", value: "115s", color: "text-zinc-500" },
                    ].map((s) => (
                      <div key={s.label} className="px-3 py-2.5 text-center">
                        <div className={`f-mono text-sm font-medium ${s.color}`}>{s.value}</div>
                        <div className="text-zinc-600 text-[10px] mt-0.5">{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Features ── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="text-center mb-12">
            <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-3">Capacidades</p>
            <h2 className="f-brico text-3xl font-bold text-white mb-2.5">Todo lo que necesitas saber</h2>
            <p className="text-zinc-500 text-sm">Un agente de IA que actúa como tu equipo de QA interno.</p>
          </div>

          <div className="rounded-xl overflow-hidden border border-zinc-800/80" style={{ background: "rgba(39,39,42,0.5)" }}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px">
              {FEATURES.map((f) => (
                <div key={f.title} className="feat-cell p-6 bg-zinc-950">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center mb-4"
                    style={{
                      background: "linear-gradient(135deg, rgba(59,130,246,0.15), rgba(59,130,246,0.04))",
                      border: "1px solid rgba(59,130,246,0.18)",
                    }}
                  >
                    {f.icon}
                  </div>
                  <h3 className="f-brico font-semibold text-zinc-100 text-sm mb-1.5">{f.title}</h3>
                  <p className="text-[13px] text-zinc-500 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="como-funciona" className="relative py-20 overflow-hidden" style={DOT_BG}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 relative">
            <div className="text-center mb-12">
              <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-3">Proceso</p>
              <h2 className="f-brico text-3xl font-bold text-white mb-2.5">Cómo funciona</h2>
              <p className="text-zinc-500 text-sm">Tres pasos, sin configuración, sin instalación.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto relative">
              <div
                className="hidden sm:block absolute left-0 right-0"
                style={{
                  top: "30px",
                  height: "1px",
                  background: "linear-gradient(to right, transparent 8%, rgba(59,130,246,0.3) 25%, rgba(59,130,246,0.3) 75%, transparent 92%)",
                }}
                aria-hidden="true"
              />
              {STEPS.map((s) => (
                <div key={s.n} className="text-center relative group">
                  <div className="inline-flex items-center justify-center w-[60px] h-[60px] rounded-xl border border-zinc-800 bg-zinc-950 mb-5 mx-auto relative z-10 group-hover:border-blue-500/40 transition-colors duration-200">
                    <span className="f-mono text-base font-medium text-blue-400">{s.n}</span>
                  </div>
                  <h3 className="f-brico font-semibold text-zinc-100 text-sm mb-1.5">{s.title}</h3>
                  <p className="text-[13px] text-zinc-500 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Pricing ── */}
        <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="text-center mb-12">
            <p className="f-mono text-blue-500 text-[10px] tracking-widest uppercase mb-3">Planes</p>
            <h2 className="f-brico text-3xl font-bold text-white mb-2.5">Precios simples</h2>
            <p className="text-zinc-500 text-sm">Empieza gratis. Escala cuando lo necesites.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto items-center">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-xl p-6 border transition-all ${
                  plan.highlight
                    ? "pro-glow bg-zinc-900 border-blue-500/35 sm:scale-[1.04]"
                    : "bg-zinc-900/50 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                {plan.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-blue-500 text-black f-mono text-[10px] font-bold tracking-widest whitespace-nowrap">
                    MÁS POPULAR
                  </div>
                )}
                <p className="f-mono text-[10px] text-zinc-500 uppercase tracking-widest mb-2">{plan.name}</p>
                <div className="flex items-baseline gap-1 mb-5">
                  <span className="f-brico text-3xl font-bold text-white">{plan.price}</span>
                  <span className="text-zinc-500 text-xs">/mes</span>
                </div>
                <ul className="space-y-2 mb-6">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-[13px] text-zinc-400">
                      <svg className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/dashboard"
                  className={`block w-full py-2.5 rounded-lg text-sm font-semibold text-center transition-all ${
                    plan.highlight
                      ? "bg-blue-500 hover:bg-blue-400 text-black"
                      : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                  }`}
                >
                  Empezar
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* ── Bottom CTA ── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
          <div className="cta-mesh relative rounded-2xl overflow-hidden border border-zinc-800/80 p-12 sm:p-16 text-center">
            <p className="f-mono text-blue-400 text-[10px] tracking-widest uppercase mb-4">¿Listo para empezar?</p>
            <h2 className="f-brico text-3xl sm:text-4xl font-bold text-white mb-4 leading-tight">
              ¿Tu sitio está<br />
              <span className="f-serif italic acc">pasando el QA?</span>
            </h2>
            <p className="text-zinc-400 text-sm mb-8 max-w-md mx-auto leading-relaxed">
              Cada día que un issue crítico está activo en producción es un día en que estás
              perdiendo clientes y conversiones.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-500 hover:bg-blue-400 text-black font-semibold text-sm transition-all hover:shadow-xl hover:shadow-blue-500/20 hover:-translate-y-0.5"
            >
              Analiza tu sitio ahora — gratis
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </Link>
          </div>
        </section>
      </div>

      {/* ── Footer ── */}
      <footer className="border-t border-zinc-800 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between text-sm text-zinc-500">
          <span>© 2026 Hunter QA. All rights reserved.</span>
          <span>Powered by Claude AI</span>
        </div>
      </footer>
    </>
  );
}
