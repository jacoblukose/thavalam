import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { fetchCurrentUser } from "@/lib/api";
import { canViewMobileApp, canViewPartnerDemo } from "@/lib/mobile-access";

export type HomeSection = "home" | "features" | "how-it-works";

export function SiteHeader({
  activeSection,
  onSelectSection,
  onSignInClick,
}: {
  activeSection?: HomeSection;
  onSelectSection?: (section: HomeSection) => void;
  onSignInClick?: () => void;
}) {
  const [location, navigate] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const isHome = location === "/";
  const isGarage = location.startsWith("/garage");
  const isMobile = location.startsWith("/mobile");
  const isPartners = location.startsWith("/partners");
  const showMobileApp = canViewMobileApp(user?.email);
  const showPartnerDemo = canViewPartnerDemo(user?.email);

  function handleSectionNav(section: HomeSection) {
    setMenuOpen(false);
    if (isHome && onSelectSection) {
      onSelectSection(section);
      return;
    }
    if (section === "home") {
      window.scrollTo({ top: 0, behavior: "auto" });
      navigate("/");
      return;
    }
    navigate("/");
    window.setTimeout(() => {
      const el = document.getElementById(section);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  const activeHomeTab: HomeSection | null = isHome ? (activeSection ?? "home") : null;

  return (
    <header className="sticky top-0 z-40 border-b border-white/20 bg-[#5F7536]/95 backdrop-blur-md">
      <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 md:gap-8">
        <button
          type="button"
          onClick={() => handleSectionNav("home")}
          className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Logo className="size-5 text-white" />
          <span className="rg-title text-[15px] font-medium tracking-tight">
            Pocket Garage
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-7 text-[13px] font-normal text-[#E9EEDB]">
          <button
            type="button"
            onClick={() => handleSectionNav("home")}
            className={`relative py-4 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeHomeTab === "home" ? "text-white font-medium" : "hover:text-white"
            }`}
          >
            Home
            {activeHomeTab === "home" && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => handleSectionNav("features")}
            className={`relative py-4 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeHomeTab === "features" ? "text-white font-medium" : "hover:text-white"
            }`}
          >
            Features
            {activeHomeTab === "features" && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => handleSectionNav("how-it-works")}
            className={`relative py-4 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeHomeTab === "how-it-works" ? "text-white font-medium" : "hover:text-white"
            }`}
          >
            How it works
            {activeHomeTab === "how-it-works" && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
            )}
          </button>
          <Link
            href="/garage"
            className={`relative py-4 whitespace-nowrap shrink-0 transition-colors ${
              isGarage ? "text-white font-medium" : "hover:text-white"
            }`}
          >
            Garage
            {isGarage && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
            )}
          </Link>
          {showMobileApp && (
            <Link
              href="/mobile"
              className={`relative py-4 whitespace-nowrap shrink-0 transition-colors ${
                isMobile ? "text-white font-medium" : "hover:text-white"
              }`}
            >
              Mobile app
              {isMobile && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
              )}
            </Link>
          )}
          {showPartnerDemo && (
            <Link
              href="/partners"
              className={`relative py-4 whitespace-nowrap shrink-0 transition-colors ${
                isPartners ? "text-white font-medium" : "hover:text-white"
              }`}
            >
              Partners
              {isPartners && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
              )}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {user && <NotificationBell />}
          {user ? (
            <div className="text-white [&_button]:text-white">
              <UserMenu />
            </div>
          ) : onSignInClick ? (
            <Button
              onClick={onSignInClick}
              className="h-8 rounded-md bg-[#FEC868] px-3.5 text-[12px] font-medium text-[#473C33] hover:bg-[#fbd180] cursor-pointer whitespace-nowrap shrink-0 sm:px-4"
            >
              Sign in
            </Button>
          ) : (
            <a href="/api/auth/google">
              <Button className="h-8 rounded-md bg-[#FEC868] px-3.5 text-[12px] font-medium text-[#473C33] hover:bg-[#fbd180] cursor-pointer whitespace-nowrap shrink-0 sm:px-4">
                Sign in
              </Button>
            </a>
          )}
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex size-9 items-center justify-center rounded-md text-white/90 hover:bg-white/10 hover:text-white md:hidden cursor-pointer"
          >
            {menuOpen ? <X className="size-5" strokeWidth={1.75} /> : <Menu className="size-5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="border-t border-white/15 bg-[#5F7536] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1 text-[14px] text-[#E9EEDB]">
            <button
              type="button"
              onClick={() => handleSectionNav("home")}
              className={`rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                activeHomeTab === "home" ? "bg-white/12 font-medium text-white" : "hover:bg-white/10 hover:text-white"
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleSectionNav("features")}
              className={`rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                activeHomeTab === "features" ? "bg-white/12 font-medium text-white" : "hover:bg-white/10 hover:text-white"
              }`}
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => handleSectionNav("how-it-works")}
              className={`rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                activeHomeTab === "how-it-works" ? "bg-white/12 font-medium text-white" : "hover:bg-white/10 hover:text-white"
              }`}
            >
              How it works
            </button>
            <Link
              href="/garage"
              onClick={() => setMenuOpen(false)}
              className={`rounded-lg px-3 py-2.5 transition-colors ${
                isGarage ? "bg-white/12 font-medium text-white" : "hover:bg-white/10 hover:text-white"
              }`}
            >
              Garage
            </Link>
            {showMobileApp && (
              <Link
                href="/mobile"
                onClick={() => setMenuOpen(false)}
                className={`rounded-lg px-3 py-2.5 transition-colors ${
                  isMobile ? "bg-white/12 font-medium text-white" : "hover:bg-white/10 hover:text-white"
                }`}
              >
                Mobile app
              </Link>
            )}
            {showPartnerDemo && (
              <Link
                href="/partners"
                onClick={() => setMenuOpen(false)}
                className={`rounded-lg px-3 py-2.5 transition-colors ${
                  isPartners ? "bg-white/12 font-medium text-white" : "hover:bg-white/10 hover:text-white"
                }`}
              >
                Partners
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
