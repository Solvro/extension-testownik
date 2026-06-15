import { mapNotebookLmQuiz } from "@/sources/notebooklm/mapping";
import type { NotebookLmQuizPayload } from "@/sources/notebooklm/types";
import type { SourceImportAdapter } from "@/sources/types";

export const NOTEBOOKLM_STATE_CHANGED_EVENT =
  "testownik:notebooklm-state-change";

export const notebookLmSourceAdapter: SourceImportAdapter<NotebookLmQuizPayload> =
  {
    id: "notebooklm",
    displayName: "NotebookLM",
    stateChangedEvent: NOTEBOOKLM_STATE_CHANGED_EVENT,
    mapToTestownik: mapNotebookLmQuiz,
  };

export function dispatchNotebookLmStateChanged() {
  window.dispatchEvent(new CustomEvent(NOTEBOOKLM_STATE_CHANGED_EVENT));
}
