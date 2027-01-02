import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { fetchCurrentUser } from "@/lib/api";
import { canViewMobileApp } from "@/lib/mobile-access";
import { BRAND_THEMES, useBrandTheme, type BrandTheme } from "@/lib/brand-theme";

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
  const isPartners = location === "/partners" || location.startsWith("/partners/");
  const showMobileApp = canViewMobileApp(user?.email);
  const { brand, setBrand, canSwitchBrand } = useBrandTheme();
  const isPorsche = brand === "porsche";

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
        <div className="flex items-center gap-2 shrink-0">
          {canSwitchBrand ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0 cursor-pointer rounded-md px-1.5 py-1 hover:bg-white/10 transition-colors"
                  aria-label="Switch brand edition"
                >
                  {isPorsche ? (
                    <span className="flex items-center gap-2.5">
                      {/* Minimalist crest-free geometric motorsport emblem */}
                      <svg
                        viewBox="0 0 24 28"
                        className="h-6 w-5 shrink-0"
                        aria-hidden="true"
                      >
                        <path
                          d="M2 2h20v14c0 5.5-4.8 9-10 10.5C6.8 25 2 21.5 2 16V2z"
                          fill="#121212"
                          stroke="#D4AF37"
                          strokeWidth="1.5"
                        />
                        <rect x="6" y="6" width="3" height="14" fill="#B12B28" />
                        <rect x="11" y="6" width="2" height="14" fill="#D4AF37" />
                        <rect x="15" y="6" width="3" height="14" fill="#B12B28" />
                      </svg>
                      <span className="flex flex-col items-start leading-none">
                        <span className="text-[13px] font-semibold tracking-[0.28em] text-white">
                          PORSCHE
                        </span>
                        <span className="text-[9px] tracking-[0.08em] text-[#BDBDBD] mt-0.5">
                          by Pocket Garage · Concept
                        </span>
                      </span>
                    </span>
                  ) : (
                    <>
                      <Logo className="size-5 text-white" />
                      <span className="rg-title text-[15px] font-medium tracking-tight">
                        Pocket Garage
                      </span>
                    </>
                  )}
                  <ChevronDown className="size-3.5 text-white/75" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 bg-white border-[#DEDEDE] text-[#121212]">
                <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.08em] text-[#695C50]">
                  OEM Brand Preview (Owner-only)
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(Object.keys(BRAND_THEMES) as BrandTheme[]).map((themeId) => {
                  const opt = BRAND_THEMES[themeId];
                  const active = brand === themeId;
                  return (
                    <DropdownMenuItem
                      key={themeId}
                      onClick={() => setBrand(themeId)}
                      className="flex items-center justify-between gap-2 cursor-pointer py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="size-5 rounded-full border border-black/15 shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: opt.swatch }}
                        >
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: opt.accent }}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium text-[#121212] truncate">
                            {opt.label}
                          </p>
                          <p className="text-[10px] text-[#616161] truncate">
                            {opt.subtitle}
                          </p>
                        </div>
                      </div>
                      {active && <Check className="size-4 text-[#B12B28] shrink-0" />}
                    </DropdownMenuItem>
                  );
                })}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleSectionNav("home")}
                  className="text-[11px] text-[#616161] cursor-pointer"
                >
                  Go to homepage
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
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
          )}
        </div>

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
            <a href={isPartners ? "/api/auth/google?returnTo=/partners" : "/api/auth/google?returnTo=/garage"}>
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
            <Link
              href="/partners"
              onClick={() => setMenuOpen(false)}
              className={`rounded-lg px-3 py-2.5 transition-colors ${
                isPartners ? "bg-white/12 font-medium text-white" : "hover:bg-white/10 hover:text-white"
              }`}
            >
              Partners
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
          </div>
        </nav>
      )}
    </header>
  );
}
