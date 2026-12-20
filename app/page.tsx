import { catalog, findItem } from "@/lib/catalog";
import { Footer, Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Loader, loaderScript } from "@/components/Loader";
import { ProblemStrip } from "@/components/ProblemStrip";
import { Lookbook } from "@/components/Lookbook";
import { Inspect } from "@/components/Inspect";
import { ProofSection } from "@/components/ProofSection";
import { HowItWorks } from "@/components/HowItWorks";
import { Faq } from "@/components/Faq";
import { BusinessModel } from "@/components/BusinessModel";
import { Tilt } from "@/components/Tilt";

export default function Home() {
  const preload = ["01", "02", "03", "04"].map((id) => findItem(id)!.thumb);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: loaderScript }} />
      <Loader images={preload} thumb={catalog.items[0].thumb} />
      <Header current="home" />
      <main id="main">
        <Hero />
        <Inspect />
        <Lookbook />
        <HowItWorks />
        <ProofSection />
        <ProblemStrip />
        <BusinessModel />
        <Faq />
      </main>
      <Footer />
      <Tilt />
    </>
  );
}
