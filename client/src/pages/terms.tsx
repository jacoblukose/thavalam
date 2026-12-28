import { Link } from "wouter";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Terms() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer">
            <Logo className="size-6 text-[#5F7536]" />
            <span className="rg-title text-lg font-semibold tracking-tight">Pocket Garage</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-8">
        <Link href="/">
          <Button variant="ghost" className="mb-6 -ml-2 gap-1.5 rounded-full text-sm text-muted-foreground hover:text-foreground cursor-pointer">
            <ChevronLeft className="size-4" strokeWidth={1.75} />
            Back home
          </Button>
        </Link>

        <article className="rounded-xl border border-border bg-background p-7 sm:p-11">
          <h1 className="rg-title text-3xl font-semibold tracking-tight sm:text-4xl">
            Terms of Service
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Last updated: March 22, 2026</p>

          <div className="mt-9 space-y-7 text-[15px] leading-relaxed text-foreground/90">
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">1. Acceptance</h2>
              <p className="mt-2">By accessing or using Pocket Garage, operated via pocketgarage.club, you agree to these Terms of Service.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">2. Description of service</h2>
              <p className="mt-2">Pocket Garage helps you organize vehicles, maintenance logs, fuel efficiency, documents, and build notes in one place.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">3. Your data</h2>
              <p className="mt-2">You retain full ownership of everything you record in Pocket Garage. See our <Link href="/privacy" className="text-[#55692A] underline underline-offset-4">Privacy Policy</Link> for how we store and handle your data.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">4. Acceptable use</h2>
              <p className="mt-2">Do not upload malicious content, attempt unauthorized access to other users' vehicles, or disrupt the service.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">5. Contact</h2>
              <p className="mt-2">Questions or feedback can be sent to <a href="mailto:support@pocketgarage.club" className="text-[#55692A] underline underline-offset-4">support@pocketgarage.club</a>.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">6. Governing law</h2>
              <p className="mt-2">These Terms are governed by the laws of India, subject to the jurisdiction of the courts in Kerala, India.</p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
