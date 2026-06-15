import type { TestownikCreateQuizBody } from "@/types/testownik";

export interface SourceSnapshot<TPayload> {
  payload: TPayload | null;
  title: string | null;
  detectedAt: number | null;
}

export interface SkippedQuestion {
  index: number;
  question: string;
  reason: string;
}

export interface MappedQuiz {
  body: TestownikCreateQuizBody;
  skipped: SkippedQuestion[];
  totalQuestions: number;
}

export interface SourceImportAdapter<TPayload> {
  id: string;
  displayName: string;
  stateChangedEvent: string;
  mapToTestownik: (
    payload: TPayload,
    title?: string | null,
  ) => MappedQuiz;
}
