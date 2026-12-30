import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "pg_pwa_install_dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface WindowWithInstallPrompt extends Window {
  __pgInstallPrompt?: BeforeInstallPromptEvent | null;
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isClassicIos = /iPad|iPhone|iPod/.test(ua);
  const isIpadOsDesktopUa = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return isClassicIos || isIpadOsDesktopUa;
}

export function InstallPwaBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (isStandaloneMode()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // Ignore storage access errors in restricted contexts.
    }
    setDismissed(false);

    if (isIosDevice()) {
      setShowIosTip(true);
    }

    const win = window as WindowWithInstallPrompt;
    if (win.__pgInstallPrompt) {
      setDeferredPrompt(win.__pgInstallPrompt);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      win.__pgInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handlePromptReady = () => {
      if (win.__pgInstallPrompt) {
        setDeferredPrompt(win.__pgInstallPrompt);
      }
    };

    const handleInstalled = () => {
      win.__pgInstallPrompt = null;
      setDeferredPrompt(null);
      setShowIosTip(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("pg-install-prompt-ready", handlePromptReady);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("pg-install-prompt-ready", handlePromptReady);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (dismissed || (!deferredPrompt && !showIosTip)) {
    return null;
  }

  const dismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    setShowIosTip(false);
    (window as WindowWithInstallPrompt).__pgInstallPrompt = null;
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage errors.
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDismissed(true);
    }
    (window as WindowWithInstallPrompt).__pgInstallPrompt = null;
    setDeferredPrompt(null);
  };

  return (
    <div className="fixed inset-x-4 top-16 z-50 mx-auto max-w-md rounded-xl border border-[#E4AE4E] bg-[#FEC868] px-4 py-3 text-[#473C33] shadow-lg sm:top-[68px]">
      <div className="flex items-center gap-3">
        <img
          src="/pwa-192.png"
          alt="Pocket Garage"
          className="size-10 shrink-0 rounded-lg border border-white/60 bg-white shadow-sm"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#473C33]">Install Pocket Garage</p>
          {deferredPrompt ? (
            <p className="text-xs text-[#473C33]/85">Add to your home screen for quick access.</p>
          ) : (
            <p className="flex flex-wrap items-center gap-1 text-xs text-[#473C33]/85">
              <span>Tap</span>
              <Share className="inline size-3.5 text-[#473C33]" strokeWidth={2} />
              <span>then</span>
              <strong className="font-semibold text-[#473C33]">Add to Home Screen</strong>
            </p>
          )}
        </div>

        {deferredPrompt ? (
          <Button
            size="sm"
            onClick={() => void handleInstall()}
            className="h-8 shrink-0 rounded-md bg-[#473C33] px-3 text-xs font-medium text-[#FAF7F2] hover:bg-[#382F28] cursor-pointer"
          >
            <Download className="mr-1.5 size-3.5" strokeWidth={1.75} />
            Install
          </Button>
        ) : null}

        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="grid size-7 shrink-0 place-items-center rounded-md text-[#473C33]/75 hover:bg-[#473C33]/10 hover:text-[#473C33] cursor-pointer"
        >
          <X className="size-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
