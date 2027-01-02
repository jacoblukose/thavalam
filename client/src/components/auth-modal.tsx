import { Link } from "wouter";
import { Car, Lock, Store } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function GoogleIcon({ className = "size-4 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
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
  const isSignup = mode === "signup";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-[#2E261F]/50 backdrop-blur-[2px]"
        className="w-[calc(100%-2rem)] max-w-[420px] gap-0 rounded-2xl border border-[#E4DDD0] bg-[#F9F6F0] p-7 text-[#473C33] shadow-[0_24px_60px_-20px_rgba(71,60,51,0.3)] sm:p-8"
      >
        <div className="text-center">
          <DialogTitle className="rg-title text-[23px] leading-[1.15] font-medium tracking-tight text-[#473C33]">
            {isSignup ? "Start your garage" : "Sign in to Pocket Garage"}
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-[13.5px] leading-relaxed text-[#695C50]">
            Choose your account type.
          </DialogDescription>
        </div>

        <div className="mt-6 space-y-3">
          {/* Vehicle Owner */}
          <div className="rounded-xl border border-[#CFD9B5] bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#EDF1E1] text-[#55692A]">
                <Car className="size-4.5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[#473C33]">Vehicle Owner</p>
                <p className="text-[12px] text-[#695C50]">
                  Cars, bikes, service bills &amp; renewals
                </p>
              </div>
            </div>
            <a href="/api/auth/google?returnTo=/garage" className="mt-3.5 block">
              <Button className="h-10 w-full justify-center gap-2.5 rounded-lg bg-[#FEC868] text-[13px] font-medium text-[#473C33] shadow-none transition-colors hover:bg-[#f5bd58] cursor-pointer">
                <span className="grid size-5 place-items-center rounded-full bg-white">
                  <GoogleIcon className="size-3.5" />
                </span>
                Continue with Google
              </Button>
            </a>
          </div>

          {/* Service Partner */}
          <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF7F2] p-4">
            <div className="flex items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#FAECE0] text-[#9B4E19]">
                <Store className="size-4" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[14px] font-medium text-[#473C33]">Service Partner</p>
                  <span className="inline-flex items-center gap-0.5 rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-1.5 py-0.5 text-[10px] font-medium text-[#9B4E19]">
                    <Lock className="size-2.5" /> Invite-only
                  </span>
                </div>
                <p className="text-[12px] text-[#695C50]">
                  Workshops, detailing studios &amp; dealers
                </p>
              </div>
            </div>
            <a href="/api/auth/google?returnTo=/partners" className="mt-3.5 block">
              <Button
                variant="outline"
                className="h-10 w-full justify-center gap-2.5 rounded-lg border-[#D2C9B8] bg-white text-[13px] font-medium text-[#473C33] shadow-none transition-colors hover:border-[#9B4E19]/45 hover:bg-[#FAECE0]/35 cursor-pointer"
              >
                <GoogleIcon className="size-3.5" />
                Continue with Google
              </Button>
            </a>
          </div>
        </div>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-[#695C50]">
          By continuing, you agree to our{" "}
          <Link
            href="/terms"
            onClick={() => onOpenChange(false)}
            className="underline underline-offset-2 hover:text-[#473C33]"
          >
            Terms
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            onClick={() => onOpenChange(false)}
            className="underline underline-offset-2 hover:text-[#473C33]"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </DialogContent>
    </Dialog>
  );
}
