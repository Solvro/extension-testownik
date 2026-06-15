import { isNotebookLmQuizPayload } from "@/sources/notebooklm/mapping";
import type { QuizDataMessage } from "@/sources/notebooklm/types";

function readPayloadFromAppRoot(): unknown {
  const appRoot = document.querySelector<HTMLElement>("app-root[data-app-data]");
  const raw = appRoot?.getAttribute("data-app-data");
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function payloadSignature(payload: unknown): string {
  if (!isNotebookLmQuizPayload(payload)) {
    return "";
  }

  return `${payload.quiz.length}:${payload.quiz
    .map((question) => question.question)
    .join("|")}`;
}

function postQuizPayload(payload: unknown): boolean {
  if (!isNotebookLmQuizPayload(payload)) {
    return false;
  }

  const message: QuizDataMessage = {
    source: "testownik-ext",
    type: "QUIZ_DATA",
    payload,
  };
  window.parent.postMessage(message, "*");
  return true;
}

export default defineContentScript({
  matches: ["https://*.scf.usercontent.goog/*"],
  allFrames: true,
  matchOriginAsFallback: true,
  runAt: "document_idle",
  main() {
    let lastSignature = "";

    const scan = () => {
      const payload = readPayloadFromAppRoot();
      const signature = payloadSignature(payload);
      if (!signature || signature === lastSignature) {
        return;
      }
      if (postQuizPayload(payload)) {
        lastSignature = signature;
      }
    };

    scan();

    const observer = new MutationObserver(scan);
    observer.observe(document.documentElement, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ["data-app-data"],
    });
  },
});
