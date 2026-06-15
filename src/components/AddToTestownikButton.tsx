import { BookPlusIcon, CheckCircle2Icon, Loader2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import type {
  SourceImportAdapter,
  SourceSnapshot,
} from "@/sources/types";
import type {
  AuthState,
  BackgroundRequest,
  BackgroundResponse,
} from "@/types/testownik";

interface AddToTestownikButtonProps<TPayload> {
  source: SourceImportAdapter<TPayload>;
  getSnapshot: () => SourceSnapshot<TPayload>;
}

const emptyAuthState: AuthState = {
  isAuthenticated: false,
  expiresAt: null,
  scope: "",
};

async function sendBackgroundMessage(
  message: BackgroundRequest,
): Promise<BackgroundResponse> {
  try {
    if (!browser.runtime?.id) {
      return {
        ok: false,
        error: "Odśwież stronę po przeładowaniu rozszerzenia.",
      };
    }
    return await browser.runtime.sendMessage(message);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error && error.message.includes("context invalidated")
          ? "Odśwież stronę po przeładowaniu rozszerzenia."
          : error instanceof Error
            ? error.message
            : "Nie udało się połączyć z rozszerzeniem.",
    };
  }
}

export function AddToTestownikButton<TPayload>({
  source,
  getSnapshot,
}: AddToTestownikButtonProps<TPayload>) {
  const [snapshot, setSnapshot] =
    useState<SourceSnapshot<TPayload>>(getSnapshot);
  const [authState, setAuthState] = useState<AuthState>(emptyAuthState);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    const updateSnapshot = () => setSnapshot(getSnapshot());
    window.addEventListener(source.stateChangedEvent, updateSnapshot);
    updateSnapshot();
    return () =>
      window.removeEventListener(source.stateChangedEvent, updateSnapshot);
  }, [getSnapshot, source.stateChangedEvent]);

  useEffect(() => {
    void sendBackgroundMessage({ type: "GET_AUTH_STATE" }).then((response) => {
      if (response.ok && "authState" in response) {
        setAuthState(response.authState);
      }
      if (!response.ok) {
        console.debug("[Testownik] Auth state unavailable", response.error);
      }
      setLoadingAuth(false);
    });
  }, []);

  useEffect(() => {
    setCreated(false);
  }, [snapshot.detectedAt]);

  const hasQuiz = snapshot.payload !== null;

  async function ensureAuthenticated() {
    if (authState.isAuthenticated) {
      return true;
    }

    const response = await sendBackgroundMessage({ type: "LOGIN" });
    if (response.ok && "authState" in response) {
      setAuthState(response.authState);
      return response.authState.isAuthenticated;
    }

    toast.error(response.ok ? "Nie udało się zalogować." : response.error);
    return false;
  }

  async function handleClick() {
    if (snapshot.payload === null) {
      toast.error("Quiz nie został jeszcze wykryty.");
      return;
    }

    setBusy(true);
    try {
      const authenticated = await ensureAuthenticated();
      if (!authenticated) {
        return;
      }

      const mapped = source.mapToTestownik(snapshot.payload, snapshot.title);
      if (mapped.body.questions.length === 0) {
        toast.error("Nie znaleziono poprawnych pytań do importu.");
        return;
      }

      const response = await sendBackgroundMessage({
        type: "CREATE_QUIZ",
        body: mapped.body,
      });

      if (response.ok && "quiz" in response) {
        setCreated(true);
        const skippedText =
          mapped.skipped.length > 0
            ? ` Pominięto ${mapped.skipped.length} niepoprawnych pytań.`
            : "";
        toast.success(`Quiz utworzony w Testowniku.${skippedText}`, {
          action: {
            label: "Otwórz",
            onClick: () => window.open(response.quizUrl, "_blank", "noopener"),
          },
        });
        return;
      }

      if (!response.ok && response.authRequired) {
        setAuthState(emptyAuthState);
      }
      toast.error(
        response.ok ? "Nie udało się utworzyć quizu." : response.error,
      );
    } finally {
      setBusy(false);
    }
  }

  const disabled = !hasQuiz || loadingAuth || busy || created;
  const label = created
    ? "Dodano do Testownika"
    : hasQuiz
      ? "Dodaj do Testownika"
      : "Quiz niewykryty";

  return (
    <div className="testownik-root">
      <Button
        type="button"
        variant="cta"
        className="h-10 w-full max-w-full min-w-0 [flex-shrink:1] [inline-size:100%] overflow-hidden px-3"
        disabled={disabled}
        onClick={handleClick}
        aria-label={label}
        title={label}
      >
        {busy || loadingAuth ? (
          <Loader2Icon data-icon="inline-start" className="animate-spin" />
        ) : created ? (
          <CheckCircle2Icon data-icon="inline-start" />
        ) : (
          <BookPlusIcon data-icon="inline-start" />
        )}
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      </Button>

      <Toaster position="bottom-right" richColors />
    </div>
  );
}
