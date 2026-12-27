import { Link } from "wouter";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Privacy() {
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
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Last updated: March 22, 2026</p>

          <div className="mt-9 space-y-7 text-[15px] leading-relaxed text-foreground/90">
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">1. Introduction</h2>
              <p className="mt-2">This Privacy Policy describes how Pocket Garage, accessible at pocketgarage.club, collects, uses, stores, and protects your information. By accessing or using Pocket Garage, you agree to this Policy.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">2. Eligibility</h2>
              <p className="mt-2">You must be at least <strong>18 years of age</strong> to use this Service. If we learn that a user is under 18, we will promptly delete their account and associated data.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">3. What we collect</h2>
              <p className="mt-2">When you sign in, we store your <strong>name</strong>, <strong>email address</strong>, and <strong>profile picture</strong> along with the vehicle details, service records, fuel logs, build notes, uploaded documents, and preferences you choose to add.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">4. Why we collect it</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>Operate Pocket Garage — tracking your vehicles, services, documents, and fuel efficiency.</li>
                <li>Authenticate your identity and keep your session secure.</li>
                <li>Improve the experience and communicate important account updates.</li>
              </ul>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">5. Cookies &amp; sessions</h2>
              <p className="mt-2">We use a single essential session cookie (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">connect.sid</code>) to keep you signed in. We do not use advertising or tracking cookies.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">6. Your rights</h2>
              <p className="mt-2">You may view, export as JSON, or permanently delete all of your data at any time from your Profile page. For questions, reach us at <a href="mailto:support@pocketgarage.club" className="text-[#55692A] underline underline-offset-4">support@pocketgarage.club</a>.</p>
            </section>
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">7. Governing law</h2>
              <p className="mt-2">This Policy is governed by the laws of India, subject to the jurisdiction of the courts in Kerala, India.</p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
