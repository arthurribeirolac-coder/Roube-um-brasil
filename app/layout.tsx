import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Arena Brasil 3D",
  description: "Um mapa para seis jogadores.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">{children}</body>
    </html>
  );
}
