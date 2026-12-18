import type { Metadata } from "next";
import { Footer, Header } from "@/components/Header";
import { ReportApp } from "@/components/ReportApp";

export const metadata: Metadata = { title: "Report" };

export default function ReportPage() {
  return (
    <>
      <Header current="report" />
      <main id="main"><ReportApp /></main>
      <Footer />
    </>
  );
}
