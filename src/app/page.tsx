import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { BusinessPanel } from "@/components/sections/BusinessPanel";
import { Contact } from "@/components/sections/Contact";
import { Faq } from "@/components/sections/Faq";
import { Features } from "@/components/sections/Features";
import { Hero } from "@/components/sections/Hero";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { MobileApp } from "@/components/sections/MobileApp";
import { Pricing } from "@/components/sections/Pricing";
import { Sectors } from "@/components/sections/Sectors";

export default function HomePage() {
  return (
    <>
      <a
        href="#contenido"
        className="sr-only z-50 rounded-lg bg-brand-600 px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <Header />
      <main id="contenido">
        <Hero />
        <Features />
        <HowItWorks />
        <Sectors />
        <MobileApp />
        <BusinessPanel />
        <Pricing />
        <Faq />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
