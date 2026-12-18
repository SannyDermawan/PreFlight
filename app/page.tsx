import { catalog, findItem } from "@/lib/catalog";
import { Footer, Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Loader, loaderScript } from "@/components/Loader";
import { ProblemStrip } from "@/components/ProblemStrip";
import { MiniScan } from "@/components/MiniScan";
import { ProofSection } from "@/components/ProofSection";
import { HowItWorks } from "@/components/HowItWorks";
import { Stats } from "@/components/Stats";
import { Faq } from "@/components/Faq";

export default function Home() {
  const preload = ["01", "03", "06", "09"].map((id) => findItem(id)!.thumb);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: loaderScript }} />
      <Loader images={preload} thumb={catalog.items[0].thumb} />
      <Header current="home" />
      <main id="main">
        <Hero />
        <ProblemStrip />
        <MiniScan />
        <ProofSection />
        <HowItWorks />
        <Stats />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
