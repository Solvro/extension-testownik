import type {
  NotebookLmQuestion,
  NotebookLmQuizPayload,
} from "@/sources/notebooklm/types";
import type { SkippedQuestion, MappedQuiz } from "@/sources/types";
import type { TestownikQuestionInput } from "@/types/testownik";

const DEFAULT_TITLE = "Quiz z NotebookLM";
const DEFAULT_DESCRIPTION = "Zaimportowano z NotebookLM";

function asNonEmptyText(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function correctRationales(question: NotebookLmQuestion): string[] {
  return question.answerOptions
    .filter((option) => option.isCorrect === true)
    .map((option) => asNonEmptyText(option.rationale))
    .filter((value): value is string => value !== null);
}

function mapQuestion(
  question: NotebookLmQuestion,
  sourceIndex: number,
): TestownikQuestionInput | SkippedQuestion {
  const text = asNonEmptyText(question.question);
  if (text === null) {
    return {
      index: sourceIndex,
      question: "",
      reason: "Brak treści pytania",
    };
  }

  const answerOptions = Array.isArray(question.answerOptions)
    ? question.answerOptions
    : [];
  if (answerOptions.length < 2) {
    return {
      index: sourceIndex,
      question: text,
      reason: "Mniej niż dwie odpowiedzi",
    };
  }

  const correctCount = answerOptions.filter(
    (option) => option.isCorrect === true,
  ).length;
  if (correctCount === 0) {
    return {
      index: sourceIndex,
      question: text,
      reason: "Brak poprawnej odpowiedzi",
    };
  }

  const explanations = [
    ...correctRationales(question),
    asNonEmptyText(question.hint),
  ].filter((value): value is string => value !== null);

  return {
    order: sourceIndex + 1,
    text,
    question_type: 0,
    multiple: correctCount > 1,
    is_ai_generated: true,
    explanation: explanations.join("\n\n"),
    answers: answerOptions.map((option, answerIndex) => ({
      order: answerIndex + 1,
      text: asNonEmptyText(option.text) ?? "",
      is_correct: option.isCorrect === true,
    })),
  };
}

export function mapNotebookLmQuiz(
  payload: NotebookLmQuizPayload,
  title?: string | null,
): MappedQuiz {
  const quiz = Array.isArray(payload.quiz) ? payload.quiz : [];
  const questions: TestownikQuestionInput[] = [];
  const skipped: SkippedQuestion[] = [];

  quiz.forEach((question, index) => {
    const mapped = mapQuestion(question, index);
    if ("reason" in mapped) {
      skipped.push(mapped);
      return;
    }
    questions.push({ ...mapped, order: questions.length + 1 });
  });

  return {
    body: {
      title: asNonEmptyText(title) ?? DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      questions,
    },
    skipped,
    totalQuestions: quiz.length,
  };
}

export function isNotebookLmQuizPayload(
  value: unknown,
): value is NotebookLmQuizPayload {
  if (value === null || typeof value !== "object") {
    return false;
  }

  const quiz = (value as { quiz?: unknown }).quiz;
  if (!Array.isArray(quiz)) {
    return false;
  }

  return quiz.every((item) => {
    if (item === null || typeof item !== "object") {
      return false;
    }
    const question = item as { question?: unknown; answerOptions?: unknown };
    return (
      typeof question.question === "string" &&
      Array.isArray(question.answerOptions)
    );
  });
}
