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
          <p className="mt-2 text-sm text-muted-foreground">Last updated: January 2, 2027</p>

          <div className="mt-9 space-y-7 text-[15px] leading-relaxed text-foreground/90">
            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">1. Who we are</h2>
              <p className="mt-2">
                This Privacy Policy describes how <strong>PocketGarage</strong> (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;), operating Pocket Garage at{" "}
                <span className="font-medium">pocketgarage.club</span> and its companion mobile apps, collects, uses, stores, and protects your information.
                By using Pocket Garage, you agree to this Policy.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">2. Eligibility</h2>
              <p className="mt-2">
                You must be at least <strong>18 years of age</strong> to use this Service. If we learn that an account belongs to someone under 18, we will promptly delete the account and associated data.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">3. Information we collect</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li><strong className="text-foreground">Account information:</strong> Name, email address, profile picture (when provided), and provider account identifier from Google Sign-In or Sign in with Apple.</li>
                <li><strong className="text-foreground">Garage records:</strong> Vehicle details (including optional registration number and VIN, if you add them), odometer readings, service records, fuel logs, EV charging logs, build notes, preferences (currency, timezone), and sharing relationships you create.</li>
                <li><strong className="text-foreground">Uploaded documents &amp; bills:</strong> Insurance policies, PUC certificates, warranties, and service bills (PDF, JPEG, PNG, or WebP) that you choose to upload or scan.</li>
                <li><strong className="text-foreground">Service partner &amp; shared bill data (invite-only pilot):</strong> If you register as a Service Partner on <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">/partners</code>, we collect your business details (workshop name, category, city, contact details, and optional GSTIN) along with the service bills and invoice metadata you submit for a vehicle.</li>
                <li><strong className="text-foreground">Mobile device data:</strong> If you enable mobile notifications, an Expo push notification token, platform (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">ios</code> / <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">android</code>), and optional device name.</li>
                <li><strong className="text-foreground">Operational logs:</strong> Basic request metadata (HTTP method, path, status code, response time, and scan outcome counts). We do not log uploaded images, PDFs, authentication tokens, or extracted document text.</li>
              </ul>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">4. How we use your information</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>Provide and operate Pocket Garage — tracking your vehicles, maintenance schedules, fuel efficiency, documents, and expiry alerts.</li>
                <li>Authenticate your account and protect sessions on web and mobile.</li>
                <li>Enable optional vehicle sharing with other registered users you explicitly invite by email.</li>
                <li>Run optional document scanning / auto-fill only when you trigger a scan.</li>
                <li>Respond to support requests, investigate abuse, and keep the service reliable.</li>
              </ul>
              <p className="mt-2 text-muted-foreground">We do <strong className="text-foreground">not</strong> sell your personal information, run third-party advertising, or build marketing profiles.</p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">5. Manual Upload vs. AI Document Scanning</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">Manual upload (no AI):</strong> Files you attach and save are uploaded directly to our private Supabase Storage bucket (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">vehicle-documents</code>) and are <strong className="text-foreground">never</strong> sent to any AI model.
                </li>
                <li>
                  <strong className="text-foreground">Optional Scan / Auto-fill (uses AI):</strong> When you choose to scan a receipt, service bill, insurance policy, or PUC certificate, the file is processed strictly in server memory and sent over HTTPS to <strong className="text-foreground">Microsoft Azure OpenAI</strong> (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">gpt-4.1-mini</code>, <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">GlobalStandard</code>) solely to extract structured fields for you to review and edit before saving. Under Microsoft&apos;s enterprise Data Protection Addendum, your submitted documents are <strong className="text-foreground">not used to train or improve AI models</strong>. Per Microsoft&apos;s default Azure OpenAI abuse-monitoring policy, prompts/outputs may be stored in an isolated Microsoft environment for up to 30 days for safety review if flagged.
                </li>
                <li>
                  Because scanning is optional, if you prefer not to send a confidential document to an AI service, you can always upload the file and enter details manually.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">6. Service providers &amp; cross-border processing</h2>
              <p className="mt-2 text-muted-foreground">We rely on the following infrastructure providers (&ldquo;sub-processors&rdquo;) to run Pocket Garage:</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li><strong className="text-foreground">Microsoft Azure</strong> — Application hosting (Central India) and optional AI document scanning via Azure OpenAI (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">GlobalStandard</code>, which may process scan requests in Azure regions outside India).</li>
                <li><strong className="text-foreground">Supabase</strong> — Managed PostgreSQL database and private encrypted file storage (Mumbai / <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">ap-south-1</code>).</li>
                <li><strong className="text-foreground">Google &amp; Apple</strong> — Identity authentication (Google OAuth / Sign in with Apple).</li>
                <li><strong className="text-foreground">Expo / Apple Push (APNs) / Firebase (FCM)</strong> — Delivery of optional mobile push notifications when enabled.</li>
              </ul>
              <p className="mt-2 text-muted-foreground">By using Pocket Garage (and specifically the optional Scan feature), you acknowledge that your data may be processed in India and, for Azure OpenAI <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">GlobalStandard</code> scans or push/auth providers, outside India under those providers&apos; data protection terms.</p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">7. Vehicle sharing</h2>
              <p className="mt-2 text-muted-foreground">
                If you share a vehicle with another Pocket Garage user by email, that user can view and interact with that vehicle&apos;s details, service records, fuel logs, build notes, and uploaded documents until you revoke access. Only share vehicles with people you trust.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">7A. Service partners &amp; shared bills (pilot)</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">Share-safe cards &amp; claim links:</strong> Partners can generate a summary bill card and a private one-time claim link (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">/claim/:token</code>) so you can add a service record and invoice copy into your garage. Summary pages hide internal storage paths, and shareable PNG cards are designed to exclude owner phone numbers, emails, and street addresses.
                </li>
                <li>
                  <strong className="text-foreground">Pending bill matching (no PII exposed):</strong> When you optionally add a registration number to a vehicle, Pocket Garage checks for unclaimed pilot bills matching that plate and shows only minimal metadata (workshop name, city, and service date) — amounts, line items, claim tokens, invoice numbers, and attached files are withheld until you claim the bill with valid proof.
                </li>
                <li>
                  <strong className="text-foreground">Pilot ownership verification note:</strong> During the current pilot, registration numbers you enter are <strong className="text-foreground">not yet verified against government RC/DigiLocker records</strong>. Only add registration numbers and claim bills for vehicles you own or are authorized to manage.
                </li>
                <li>
                  <strong className="text-foreground">Partner-side responsibility &amp; storage:</strong> Partners are required under our Terms to obtain lawful permission from their customers before uploading bills containing personal information. Once you claim a bill, its file is copied into your private storage path (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">vehicle-documents</code>) and treated like your own garage record; deleting your account permanently removes your claimed copy.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">8. Cookies, sessions &amp; local storage</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li><strong className="text-foreground">Web:</strong> A single essential HTTP-only session cookie (<code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">connect.sid</code>) keeps you signed in, plus local preference storage for light/dark theme. We do not use advertising or cross-site tracking cookies.</li>
                <li><strong className="text-foreground">Mobile:</strong> Opaque bearer authentication tokens are stored in the device&apos;s encrypted Keychain / SecureStore (and stored server-side only as SHA-256 hashes).</li>
              </ul>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">9. Security</h2>
              <p className="mt-2 text-muted-foreground">
                We protect your data using HTTPS/TLS in transit, private object storage served only through authenticated ownership-checked endpoints (with <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">no-store</code> cache headers and <code className="pg-num rounded bg-secondary px-1.5 py-0.5 text-xs">nosniff</code>), Row-Level Security with no public Data API access on our database tables, hashed mobile session tokens, and rate limiting. No online service can guarantee absolute security, so please contact us immediately if you suspect unauthorized access.
              </p>
            </section>

            <section id="delete-account">
              <h2 className="rg-title text-lg font-semibold text-foreground">10. Retention, export &amp; account deletion</h2>
              <p className="mt-2 text-muted-foreground">
                We retain your data for as long as your account remains active. You may withdraw consent, export your data as JSON, or permanently delete your account at any time:
              </p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li><strong className="text-foreground">In-app (immediate):</strong> Open your <strong>Profile</strong> page on web or mobile and select <strong>Download My Data (JSON)</strong> or <strong>Delete Account</strong>. Deletion permanently removes your user record, vehicles, logs, notes, documents, push tokens, active sessions, and associated uploaded files from storage.</li>
                <li><strong className="text-foreground">By email:</strong> If you cannot access your account, email <a href="mailto:support@pocketgarage.club" className="text-[#55692A] underline underline-offset-4">support@pocketgarage.club</a> from your registered email address with the subject &ldquo;Account Deletion Request&rdquo; and we will process it within 15 business days.</li>
              </ul>
              <p className="mt-2 text-muted-foreground">Residual copies in provider infrastructure backups or transient abuse-monitoring logs expire automatically on each provider&apos;s standard retention schedule.</p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">11. Data breaches &amp; policy updates</h2>
              <p className="mt-2 text-muted-foreground">
                In the event of a confirmed personal data breach affecting your account, we will notify affected users by email and any applicable authority as required by law. We may update this Policy from time to time and will update the &ldquo;Last updated&rdquo; date above; material changes will be highlighted in the app or by email.
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">12. Contact &amp; Grievance Officer</h2>
              <p className="mt-2 text-muted-foreground">
                For privacy questions, data rights requests, or grievances under India&apos;s Digital Personal Data Protection Act (DPDP Act, 2023), contact the PocketGarage Grievance Contact at{" "}
                <a href="mailto:support@pocketgarage.club" className="text-[#55692A] underline underline-offset-4">support@pocketgarage.club</a>.
                We aim to acknowledge requests promptly and resolve grievances within 15 business days (and within statutory timelines).
              </p>
            </section>

            <section>
              <h2 className="rg-title text-lg font-semibold text-foreground">13. Governing law</h2>
              <p className="mt-2">This Policy is governed by the laws of India, subject to the jurisdiction of the courts in Kerala, India.</p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
