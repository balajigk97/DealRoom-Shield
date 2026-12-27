import { CheckCircle2, Download, PlusSquare, Share, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isBeforeInstallPromptEvent(event: Event): event is BeforeInstallPromptEvent {
  return "prompt" in event && "userChoice" in event;
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mediaStandalone = window.matchMedia("(display-mode: standalone)").matches;
  const navStandalone = "standalone" in window.navigator && Boolean(window.navigator.standalone);
  return mediaStandalone || navStandalone;
}

function detectIos(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isIpadDesktopUa = /Macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadDesktopUa;
}

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    setInstalled(detectStandalone());
    setIsIos(detectIos());

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const onBeforeInstall = (event: Event) => {
      if (!isBeforeInstallPromptEvent(event)) return;
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void handleInstallClick()}
        className="h-9 shrink-0 border-ink-line bg-ink-line/50 text-xs font-medium text-ink-foreground hover:bg-ink-line hover:text-ink-foreground"
      >
        <Download className="size-3.5" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </Button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="size-4 text-primary" />
              Install DealRoom Shield
            </DialogTitle>
            <DialogDescription>
              Add DealRoom Shield to your home screen for full-screen access and instant offline proposal audits.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <div className="rounded-md border border-border bg-muted/40 p-3.5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                iPhone &amp; iPad (Safari){isIos ? " · Recommended" : ""}
              </p>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Share className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span>
                    Tap the <strong className="text-foreground">Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <PlusSquare className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span>
                    Scroll down and tap <strong className="text-foreground">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-risk-low" />
                  <span>
                    Tap <strong className="text-foreground">Add</strong> to launch DealRoom Shield like a native app.
                  </span>
                </li>
              </ol>
            </div>

            <div className="rounded-md border border-border bg-muted/40 p-3.5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Android &amp; Desktop (Chrome / Edge)
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Open the browser menu (<strong className="text-foreground">⋮</strong>) or address bar install icon and
                choose <strong className="text-foreground">Install app</strong> or{" "}
                <strong className="text-foreground">Add to Home screen</strong>.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
