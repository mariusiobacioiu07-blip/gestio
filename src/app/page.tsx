import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { BusinessPanel } from "@/components/sections/BusinessPanel";
import { Contact } from "@/components/sections/Contact";
import { Faq } from "@/components/sections/Faq";
import { Features } from "@/components/sections/Features";
import { Hero } from "@/components/sections/Hero";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { MobileApp } from "@/components/sections/MobileApp";
import { Pricing } from "@/components/sections/Pricing";
import { Sectors } from "@/components/sections/Sectors";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function HomePage() {
  return (
    <SiteShell>
      <Hero />
      <Features />
      <HowItWorks />
      <Sectors />
      <MobileApp />
      <BusinessPanel />
      <Pricing />
      <Faq />
      <Contact />
    </SiteShell>
  );
}
