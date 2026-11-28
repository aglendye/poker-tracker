import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted so the installed app works without reaching Google Fonts.
const fraunces = localFont({ src: "./fonts/fraunces.woff2", weight: "100 900", variable: "--font-fraunces", display: "swap" });
const inter = localFont({ src: "./fonts/inter.woff2", weight: "100 900", variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "TAJ Poker", template: "%s · TAJ Poker" },
  description: "Private tracker for home poker games.",
  applicationName: "TAJ Poker",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "TAJ Poker", statusBarStyle: "black-translucent" },
  icons: { apple: "/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0a2c20",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
