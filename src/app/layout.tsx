import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Nenhum texto usa a fonte mono ainda. Sem preload, o navegador só baixa o
  // arquivo quando algum elemento usar `font-mono`.
  preload: false,
});

export const metadata: Metadata = {
  title: "CMS Consulta",
  description:
    "Consultas rápidas de CNPJ para a equipe da CMS Consultoria Empresarial.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
