import type { Metadata, Viewport } from "next";
import "./globals.css";

const DESCRIPTION =
  "Scam checking across 7 checkers (Message, Website, App, Call, UPI/QR, Screenshot, Privacy Shield) and 14 Indian languages. Deterministic rules decide the verdict; optional Gemini explains evidence in plain language.";

export const metadata: Metadata = {
  metadataBase: new URL("https://fraud.syedsenterprises.org"),
  title: "Fraud Checker by Syeds Enterprises — Rules-based scam shield",
  description: DESCRIPTION,
  applicationName: "Fraud Checker",
  authors: [{ name: "Syeds Enterprises" }],
  manifest: "/manifest.webmanifest",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Fraud Checker by Syeds Enterprises",
    description: DESCRIPTION,
    url: "https://fraud.syedsenterprises.org",
    type: "website",
    locale: "en_IN",
    siteName: "Fraud Checker by Syeds Enterprises",
    images: [{ url: "/icon-512.png", width: 512, height: 512, alt: "Fraud Checker shield mark" }],
  },
  twitter: {
    card: "summary",
    title: "Fraud Checker by Syeds Enterprises",
    description: DESCRIPTION,
    images: ["/icon-512.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
