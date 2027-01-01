import { Link } from "wouter";
import { Car, Lock, Store } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";

function GoogleIcon() {
  return (
    <svg className="size-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function AuthModal({
  open,
  onOpenChange,
  mode,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "signin" | "signup";
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-xl border border-border bg-background p-8 text-foreground shadow-lg">
        <DialogHeader className="items-center text-center">
          <div className="mx-auto mb-2 grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
            <Logo className="size-8" />
          </div>
          <DialogTitle className="rg-title text-2xl font-semibold text-foreground">
            {mode === "signup" ? "Choose your account" : "Sign in to Pocket Garage"}
          </DialogTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Continue as a vehicle owner or as a service partner.
          </p>
        </DialogHeader>

        <div className="mt-6 space-y-3">
          {/* Option 1: Vehicle Owner */}
          <a href="/api/auth/google?returnTo=/garage" className="block">
            <Button
              variant="outline"
              className="h-auto w-full items-center justify-between gap-3 rounded-xl border-border bg-white px-4 py-3.5 text-left transition-all hover:border-[#5F7536] hover:bg-[#EDF1E1]/50 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#EDF1E1] text-[#5F7536]">
                  <Car className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#473C33]">Vehicle Owner</p>
                  <p className="text-[11px] font-normal text-[#695C50]">
                    Track cars, bikes, fuel, bills &amp; renewals
                  </p>
                </div>
              </div>
              <GoogleIcon />
            </Button>
          </a>

          {/* Option 2: Service Partner */}
          <a href="/api/auth/google?returnTo=/partners" className="block">
            <Button
              variant="outline"
              className="h-auto w-full items-center justify-between gap-3 rounded-xl border-border bg-white px-4 py-3.5 text-left transition-all hover:border-[#5F7536] hover:bg-[#FAECE0]/45 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#FAECE0] text-[#9B4E19]">
                  <Store className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#473C33]">
                    Service Partner
                    <span className="inline-flex items-center gap-0.5 rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-1.5 py-0.5 text-[10px] font-medium text-[#9B4E19]">
                      <Lock className="size-2.5" /> Invite-only
                    </span>
                  </p>
                  <p className="text-[11px] font-normal text-[#695C50]">
                    Workshops, detailing, wash centres &amp; dealers
                  </p>
                </div>
              </div>
              <GoogleIcon />
            </Button>
          </a>
        </div>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          By continuing, you agree to our{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
            Privacy Policy
          </Link>
          .
        </p>
      </DialogContent>
    </Dialog>
  );
}
