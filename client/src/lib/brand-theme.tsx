import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchCurrentUser } from "@/lib/api";
import { canViewPartnerDemo } from "@/lib/mobile-access";

export type BrandTheme = "default" | "porsche";

export const BRAND_THEMES: Record<
  BrandTheme,
  {
    id: BrandTheme;
    label: string;
    subtitle: string;
    swatch: string;
    accent: string;
  }
> = {
  default: {
    id: "default",
    label: "Pocket Garage",
    subtitle: "Sage & Honey · Default",
    swatch: "#5F7536",
    accent: "#FEC868",
  },
  porsche: {
    id: "porsche",
    label: "Porsche Edition",
    subtitle: "White-label concept · Obsidian & Crimson",
    swatch: "#0D0D0D",
    accent: "#B12B28",
  },
};

const STORAGE_KEY = "pg_brand_theme_preview";

interface BrandThemeContextValue {
  brand: BrandTheme;
  setBrand: (next: BrandTheme) => void;
  canSwitchBrand: boolean;
}

const BrandThemeContext = createContext<BrandThemeContextValue>({
  brand: "default",
  setBrand: () => {},
  canSwitchBrand: false,
});

function loadStoredBrand(): BrandTheme {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "porsche" ? "porsche" : "default";
  } catch {
    return "default";
  }
}

export function BrandThemeProvider({ children }: { children: ReactNode }) {
  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const canSwitchBrand = canViewPartnerDemo(user?.email);
  const [selectedBrand, setSelectedBrand] = useState<BrandTheme>(() => loadStoredBrand());

  // Always force the default Pocket Garage brand for public visitors.
  const effectiveBrand: BrandTheme = canSwitchBrand ? selectedBrand : "default";

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveBrand === "porsche") {
      root.setAttribute("data-brand", "porsche");
    } else {
      root.removeAttribute("data-brand");
    }
    return () => {
      root.removeAttribute("data-brand");
    };
  }, [effectiveBrand]);

  function setBrand(next: BrandTheme) {
    if (!canSwitchBrand) return;
    setSelectedBrand(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <BrandThemeContext.Provider
      value={{ brand: effectiveBrand, setBrand, canSwitchBrand }}
    >
      {children}
    </BrandThemeContext.Provider>
  );
}

export function useBrandTheme() {
  return useContext(BrandThemeContext);
}
