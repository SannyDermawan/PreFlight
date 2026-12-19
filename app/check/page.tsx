import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { CheckKeyed } from "@/components/CheckApp";

export const metadata: Metadata = { title: "Check photos" };

export default function CheckPage() {
  return (
    <>
      <Header current="check" />
      <main id="main">
        <h1 className="sr-only">Check product photos for virtual try-on</h1>
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <CheckKeyed />
        </Suspense>
      </main>
    </>
  );
}
