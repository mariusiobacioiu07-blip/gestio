import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { HelpProvider } from "@/components/help/HelpProvider";
import { ComingSoonProvider } from "@/components/ui/ComingSoon";
import { site } from "@/content/site";
import "./globals.css";

// Inter (licencia OFL) servida desde el propio dominio: sin peticiones a Google Fonts.
const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  openGraph: {
    type: "website",
    siteName: site.name,
    title: site.title,
    description: site.description,
    locale: "es_ES",
  },
  twitter: { card: "summary", title: site.title, description: site.description },
};

export const viewport: Viewport = { themeColor: "#fdfeff", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={inter.variable} data-scroll-behavior="smooth">
      <body>
        <ComingSoonProvider>
          <HelpProvider>{children}</HelpProvider>
        </ComingSoonProvider>
      </body>
    </html>
  );
}
