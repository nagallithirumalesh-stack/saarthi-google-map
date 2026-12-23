import type { Metadata } from "next";
import { BottomNav } from "@/components/BottomNav";
import { FirebaseAnalytics } from "@/components/FirebaseAnalytics";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saarthi — Google Maps AI Road Trip Planner",
  description:
    "Plan smart and travel better with Saarthi powered by Google Maps AI. Dynamic worldwide road-trip planning with live OpenStreetMap/OSRM routing and AI itineraries.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased selection:bg-brand-100 selection:text-brand-900">
        <FirebaseAnalytics />
        {children}
        <BottomNav />
      </body>
    </html>
  );
}
