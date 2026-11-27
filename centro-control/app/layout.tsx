import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Centro de Control · Bodega de frío", template: "%s · Centro de Control" },
  description: "Inventario, ubicaciones, alertas e historial de la bodega de cadena de frío.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#13283b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}
