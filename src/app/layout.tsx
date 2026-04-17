import type { Metadata } from "next";
import { Literata, Manrope } from "next/font/google";

import "./globals.css";

const uiFont = Manrope({
  variable: "--font-ui",
  subsets: ["latin"],
});

const readingFont = Literata({
  variable: "--font-reading",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ShelfSpace",
  description: "Persoenliche EPUB-Bibliothek mit integriertem Browser-Reader.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className={`${uiFont.variable} ${readingFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
