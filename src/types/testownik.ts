export interface TestownikAnswerInput {
  order: number;
  text: string;
  is_correct: boolean;
}

export interface TestownikQuestionInput {
  order: number;
  text: string;
  explanation: string;
  multiple: boolean;
  question_type: 0;
  is_ai_generated: boolean;
  answers: TestownikAnswerInput[];
}

export interface TestownikCreateQuizBody {
  title: string;
  description: string;
  questions: TestownikQuestionInput[];
}

export interface TestownikQuizResponse {
  id: string;
  title: string;
  description?: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  expiresAt: number | null;
  scope: string;
}

export type BackgroundRequest =
  | { type: "LOGIN" }
  | { type: "LOGOUT" }
  | { type: "GET_AUTH_STATE" }
  | { type: "CREATE_QUIZ"; body: TestownikCreateQuizBody };

export type BackgroundResponse =
  | { ok: true; authState: AuthState }
  | { ok: true; quiz: TestownikQuizResponse; quizUrl: string }
  | { ok: true }
  | { ok: false; error: string; status?: number; authRequired?: boolean };
