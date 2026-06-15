import {
  ExternalLinkIcon,
  LogInIcon,
  LogOutIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { getRuntimeConfig } from "@/lib/config";
import type {
  AuthState,
  BackgroundRequest,
  BackgroundResponse,
} from "@/types/testownik";

const emptyAuthState: AuthState = {
  isAuthenticated: false,
  expiresAt: null,
  scope: "",
};

async function sendBackgroundMessage(
  message: BackgroundRequest,
): Promise<BackgroundResponse> {
  try {
    return await browser.runtime.sendMessage(message);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Nie udało się połączyć.",
    };
  }
}

export function PopupApp() {
  const config = useMemo(() => getRuntimeConfig(), []);
  const logoUrl = useMemo(() => browser.runtime.getURL("/icon/32.png"), []);
  const [authState, setAuthState] = useState<AuthState>(emptyAuthState);
  const [loading, setLoading] = useState(true);

  async function loadAuthState() {
    const response = await sendBackgroundMessage({ type: "GET_AUTH_STATE" });
    if (response.ok && "authState" in response) {
      setAuthState(response.authState);
    } else if (!response.ok) {
      toast.error(response.error);
    }
    setLoading(false);
  }

  useEffect(() => {
    document.documentElement.classList.add("testownik-popup-document");
    document.body.classList.add("testownik-popup-document");
    void loadAuthState();

    return () => {
      document.documentElement.classList.remove("testownik-popup-document");
      document.body.classList.remove("testownik-popup-document");
    };
  }, []);

  async function login() {
    setLoading(true);
    const response = await sendBackgroundMessage({ type: "LOGIN" });
    if (response.ok && "authState" in response) {
      setAuthState(response.authState);
      toast.success("Połączono z Testownikiem.");
    } else {
      toast.error(response.ok ? "Nie udało się połączyć." : response.error);
    }
    setLoading(false);
  }

  async function logout() {
    setLoading(true);
    const response = await sendBackgroundMessage({ type: "LOGOUT" });
    if (response.ok) {
      setAuthState(emptyAuthState);
      toast.success("Rozłączono.");
    } else {
      toast.error(response.error);
    }
    setLoading(false);
  }

  return (
    <main className="testownik-root testownik-popup-shell grid w-[320px] gap-4 p-4 text-foreground">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-base font-medium">
            <img
              src={logoUrl}
              alt=""
              className="size-5 shrink-0 rounded-xs"
              aria-hidden="true"
            />
            Testownik
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {authState.isAuthenticated ? "Połączono" : "Brak połączenia"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          render={
            <a
              href={config.frontendUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Otwórz Testownik"
            />
          }
        >
          <ExternalLinkIcon />
        </Button>
      </header>

      <section className="grid gap-1.5 rounded-md bg-muted/50 p-3 text-xs">
        <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-3">
          <span className="text-muted-foreground">API</span>
          <span className="truncate text-right font-medium">
            {config.apiBaseUrl}
          </span>
        </div>
      </section>

      {authState.isAuthenticated ? (
        <Button variant="outline" onClick={logout} disabled={loading}>
          <LogOutIcon />
          Wyloguj
        </Button>
      ) : (
        <Button onClick={login} disabled={loading}>
          <LogInIcon />
          Zaloguj do Testownika
        </Button>
      )}

      <Toaster position="bottom-right" richColors />
    </main>
  );
}
