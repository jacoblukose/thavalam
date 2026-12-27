import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { ThemedIllustration } from "@/components/themed-illustration";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 text-center text-foreground">
      <ThemedIllustration
        lightSrc="/illustrations/empty-garage.jpg"
        darkSrc="/illustrations/empty-garage-dark.jpg"
        alt="Empty garage bay illustration"
        className="mb-4 size-60"
        variant="soft"
      />
      <div className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Logo className="size-4 text-[#5F7536]" />
        <span className="pg-num">404</span>
      </div>
      <h1 className="rg-title mt-2 text-3xl font-semibold tracking-tight">
        Nothing parked here.
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        This bay is empty — let's steer you back to the main garage.
      </p>
      <Link href="/">
        <Button className="mt-6 rounded-full bg-primary px-6 text-primary-foreground cursor-pointer">
          <ArrowLeft className="mr-2 size-4" strokeWidth={1.75} />
          Back home
        </Button>
      </Link>
    </div>
  );
}
