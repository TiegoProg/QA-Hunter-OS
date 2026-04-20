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
      <body className="min-h-screen bg-zinc-950 text-zinc-100">{children}</body>
    </html>
  );
}
