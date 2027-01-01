import { useEffect } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { InstallPwaBanner } from "@/components/install-pwa-banner";
import { BrandThemeProvider } from "@/lib/brand-theme";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Garage from "@/pages/garage";
import MobileAppPage from "@/pages/mobile-app";
import Profile from "@/pages/profile";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import PartnersDemo from "@/pages/partners-demo";
import PartnersPage from "@/pages/partners";
import ClaimBillPage from "@/pages/claim-bill";

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    if (location !== "/") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [location]);
  return null;
}

function Router() {
  return (
    <>
      <ScrollToTop />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/garage" component={Garage} />
        <Route path="/mobile" component={MobileAppPage} />
        <Route path="/profile" component={Profile} />
        <Route path="/privacy" component={Privacy} />
        <Route path="/terms" component={Terms} />
        <Route path="/partners" component={PartnersPage} />
        <Route path="/partnerdemo" component={PartnersDemo} />
        <Route path="/claim/:token" component={ClaimBillPage} />
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" forcedTheme="light" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <BrandThemeProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
            <InstallPwaBanner />
          </TooltipProvider>
        </BrandThemeProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
