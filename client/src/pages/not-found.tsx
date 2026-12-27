import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 text-center text-foreground">
      <div className="mb-5 grid size-16 place-items-center rounded-2xl border border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A]">
        <Logo className="size-8" />
      </div>
      <div className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Logo className="size-4 text-[#5F7536]" />
        <span className="pg-num">404</span>
      </div>
      <h1 className="rg-title mt-2 text-3xl font-medium tracking-tight">
        Nothing parked here.
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        This bay is empty — let's steer you back to the main garage.
      </p>
      <Link href="/">
        <Button className="mt-6 h-9.5 rounded-md bg-[#FEC868] px-5 text-[13px] font-medium text-[#473C33] hover:bg-[#fbd180] cursor-pointer">
          <ArrowLeft className="mr-2 size-4" strokeWidth={1.5} />
          Back home
        </Button>
      </Link>
    </div>
  );
}
