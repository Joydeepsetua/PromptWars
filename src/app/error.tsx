"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="p-10">
      <h1>Yearly couldn’t load this page.</h1>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
