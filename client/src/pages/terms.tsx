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
          <p className="mt-2 text-sm text-muted-foreground">Last updated: January 2, 2027</p>

          <div className="mt-9 space-y-7 text-[15px] leading-relaxed text-foreground/90">
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">1. Acceptance &amp; Eligibility</h2>
              <p className="mt-2">
                These Terms of Service govern your use of Pocket Garage, operated by <strong>PocketGarage</strong> at{" "}
                <span className="font-medium">pocketgarage.club</span> and its companion mobile apps. By accessing or using the Service, you agree to these Terms.
                You must be at least <strong>18 years of age</strong> to create an account or use Pocket Garage.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">2. Description of service (record-keeping aid only)</h2>
              <p className="mt-2 text-muted-foreground">
                Pocket Garage is a personal digital garage to help you organize vehicle details, maintenance schedules, fuel logs, build notes, and document copies.
                It is strictly a <strong className="text-foreground">personal record-keeping and reminder aid</strong> — it is <strong className="text-foreground">not</strong> an official government/RTO portal, insurance provider, legal advisor, or certified mechanic.
                You remain solely responsible for verifying compliance dates (such as insurance renewal, PUC validity, and warranty terms) with official records.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">3. Your content &amp; limited license</h2>
              <p className="mt-2 text-muted-foreground">
                You retain full ownership of all data, logs, notes, and files you submit. To operate the Service, you grant PocketGarage a limited, non-exclusive, revocable license to store, back up, process, and display your content solely to provide Pocket Garage to you (and to users with whom you explicitly share a vehicle), and to transmit a document to our AI provider when you choose to use the optional Scan / Auto-fill feature.
              </p>
              <p className="mt-2 text-muted-foreground">
                You confirm that you have the legal right and permission to upload any document or personal information you submit (including policies or bills belonging to family members or co-owners). See our <Link href="/privacy" className="text-[#55692A] underline underline-offset-4">Privacy Policy</Link> for details.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">4. AI scanning &amp; accuracy</h2>
              <p className="mt-2 text-muted-foreground">
                Optional Scan / Auto-fill uses automated AI extraction, which may misread dates, amounts, odometer readings, or policy numbers — especially on blurry, skewed, or multi-page documents. You <strong className="text-foreground">must review and verify</strong> all extracted values before saving.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">5. Acceptable use</h2>
              <p className="mt-2 text-muted-foreground">
                You agree not to upload illegal or malicious files, attempt unauthorized access to other users&apos; accounts or vehicles, register a vehicle plate or claim a bill for a vehicle you do not own or have authority to manage, circumvent rate limits or security controls, scrape the Service, use automated scripts to abuse AI scanning, or disrupt Pocket Garage for others.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">5A. Service Partners &amp; Shared Bills (Invite-Only Pilot)</h2>
              <p className="mt-2 text-muted-foreground">
                If you register as a workshop, dealership, detailing studio, wash centre, or other Service Partner on <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">/partners</code>, you additionally agree that:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li><strong className="text-foreground">Lawful permission &amp; customer consent:</strong> You hold all required rights and customer permission/consent under applicable law (including India&apos;s DPDP Act, 2023) before uploading any service bill, invoice, or document containing personal information to Pocket Garage.</li>
                <li><strong className="text-foreground">Accuracy &amp; compliance:</strong> You are solely responsible for the accuracy of uploaded bills, pricing, GST/tax compliance, workmanship, parts, and any warranties offered to your customers.</li>
                <li><strong className="text-foreground">No unauthorized use:</strong> You will only issue bills for genuine services performed by your business and will not use Pocket Garage to harvest, scrape, or contact unrelated vehicle owners.</li>
                <li><strong className="text-foreground">No agency or liability:</strong> Pocket Garage is an independent record-keeping platform and is not a party to any repair contract, payment, guarantee, or dispute between you and a vehicle owner. We may revoke partner access or remove submitted bills at any time for suspected misuse or legal compliance.</li>
              </ul>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">6. Beta availability, changes &amp; termination</h2>
              <p className="mt-2 text-muted-foreground">
                Pocket Garage is actively evolving and may be offered in beta. Features, limits (including daily scan caps), and availability may change or be discontinued at any time. We recommend keeping independent copies of important documents and periodically using the JSON export tool on your Profile page.
              </p>
              <p className="mt-2 text-muted-foreground">
                You may stop using Pocket Garage and delete your account at any time (see our <a href="/privacy#delete-account" className="text-[#55692A] underline underline-offset-4">account deletion instructions</a>). We may suspend or terminate accounts that violate these Terms or threaten service stability or security.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">7. Third-party services</h2>
              <p className="mt-2 text-muted-foreground">
                Pocket Garage integrates with third-party services including Google Sign-In, Sign in with Apple, Microsoft Azure, Azure OpenAI, and Supabase. Outages or changes by those providers may temporarily affect the Service.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">8. Disclaimer of warranties (&ldquo;AS IS&rdquo;)</h2>
              <p className="mt-2 text-muted-foreground">
                To the maximum extent permitted by law, Pocket Garage is provided on an <strong>&ldquo;AS IS&rdquo;</strong> and <strong>&ldquo;AS AVAILABLE&rdquo;</strong> basis, without warranties of any kind — express or implied — including merchantability, fitness for a particular purpose, accuracy, uninterrupted availability, or error-free operation.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">9. Limitation of liability</h2>
              <p className="mt-2 text-muted-foreground">
                To the maximum extent permitted by applicable law, PocketGarage shall not be liable for any indirect, incidental, consequential, special, or punitive damages, or for any loss of data, traffic fines, penalties, lapsed insurance or PUC coverage, denied claims, missed maintenance, mechanical damage, or reliance on AI-extracted values or reminders arising from your use of (or inability to use) Pocket Garage. Where liability cannot be excluded by law, our total aggregate liability is limited to the amount you paid PocketGarage for the Service in the 12 months preceding the claim (or INR 0 if the Service is used free of charge).
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">10. Changes to these Terms</h2>
              <p className="mt-2 text-muted-foreground">
                We may update these Terms as Pocket Garage evolves and will revise the &ldquo;Last updated&rdquo; date above. Continued use of the Service after updated Terms take effect constitutes your acceptance.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">11. Contact</h2>
              <p className="mt-2">
                Questions, bug reports, or security disclosures can be sent to{" "}
                <a href="mailto:support@pocketgarage.club" className="text-[#55692A] underline underline-offset-4">support@pocketgarage.club</a>.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">12. Governing law</h2>
              <p className="mt-2">These Terms are governed by the laws of India, subject to the jurisdiction of the courts in Kerala, India.</p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
