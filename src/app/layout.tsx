import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import "./globals.css";

// Feita para distinguir O de 0 e l de 1: importa no CNPJ com letras e quando
// o CNPJ ou o NIRE é lido em voz alta na reunião.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-texto",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "CMS Consulta",
  description:
    "Consulta de CNPJ na JUCEMA e no Simples Nacional, para a equipe da CMS Consultoria Empresarial.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
