export interface NotebookLmAnswerOption {
  text: string;
  isCorrect?: boolean;
  rationale?: string;
}

export interface NotebookLmQuestion {
  question: string;
  answerOptions: NotebookLmAnswerOption[];
  hint?: string;
}

export interface NotebookLmQuizPayload {
  quiz: NotebookLmQuestion[];
}

export type QuizDataMessage = {
  source: "testownik-ext";
  type: "QUIZ_DATA";
  payload: NotebookLmQuizPayload;
};
