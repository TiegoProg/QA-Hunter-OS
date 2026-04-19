import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hunter QA — QA automatizado para tu sitio web",
  description:
    "Detecta problemas de rendimiento, SEO y links rotos antes de que te cuesten clientes. Análisis completo en menos de 2 minutos.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100">
        <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
            <a href="/" className="flex items-center gap-2 group">
              <div className="w-7 h-7 rounded-md bg-blue-500 flex items-center justify-center text-black font-bold text-sm">
                H
              </div>
              <span className="font-semibold text-zinc-100 group-hover:text-white transition-colors">
                Hunter QA
              </span>
            </a>
            <nav className="flex items-center gap-6">
              <a
                href="/#como-funciona"
                className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                Producto
              </a>
              <a
                href="/#pricing"
                className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                Precios
              </a>
              <a
                href="/dashboard"
                className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
              >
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
        <main>{children}</main>
        <footer className="border-t border-zinc-800 mt-20 py-8">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between text-sm text-zinc-500">
            <span>© 2026 Hunter QA. All rights reserved.</span>
            <span>Powered by Claude AI</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
