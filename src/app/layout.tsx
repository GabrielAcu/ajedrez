import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "Ajedrez en Familia — Aprender y Jugar",
  description:
    "App mobile para aprender los principios básicos del ajedrez, evitar errores y jugar online en familia.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Ajedrez",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  userScalable: true,
  themeColor: "#0f172a",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-dvh bg-slate-950 text-slate-50 antialiased font-sans text-base selection:bg-emerald-500/30">
        <AuthProvider>
          <main className="max-w-lg mx-auto min-h-dvh pb-28 px-4 pt-4">
            {children}
          </main>
          <BottomNav />
        </AuthProvider>
      </body>
    </html>
  );
}
