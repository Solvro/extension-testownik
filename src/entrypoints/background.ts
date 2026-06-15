import { getQuizUrl, getRuntimeConfig } from "@/lib/config";
import {
  AuthRequiredError,
  getAuthState,
  getValidToken,
  login,
  logout,
  refreshToken,
} from "@/lib/oauth";
import { ApiError, postQuiz } from "@/lib/testownik-api";
import type {
  BackgroundRequest,
  BackgroundResponse,
} from "@/types/testownik";

async function createQuiz(
  message: Extract<BackgroundRequest, { type: "CREATE_QUIZ" }>,
): Promise<BackgroundResponse> {
  const config = getRuntimeConfig();
  let token = await getValidToken();

  try {
    const quiz = await postQuiz(config.apiBaseUrl, message.body, token.access_token);
    return { ok: true, quiz, quizUrl: getQuizUrl(quiz.id) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      token = await refreshToken(true);
      const quiz = await postQuiz(
        config.apiBaseUrl,
        message.body,
        token.access_token,
      );
      return { ok: true, quiz, quizUrl: getQuizUrl(quiz.id) };
    }

    throw error;
  }
}

async function handleMessage(
  message: BackgroundRequest,
): Promise<BackgroundResponse> {
  try {
    switch (message.type) {
      case "LOGIN":
        return { ok: true, authState: await login() };
      case "LOGOUT":
        await logout();
        return { ok: true };
      case "GET_AUTH_STATE":
        return { ok: true, authState: await getAuthState() };
      case "CREATE_QUIZ":
        return createQuiz(message);
      default:
        return { ok: false, error: "Unsupported message type." };
    }
  } catch (error) {
    if (error instanceof AuthRequiredError) {
      return { ok: false, error: error.message, authRequired: true };
    }
    if (error instanceof ApiError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected extension error.",
    };
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: unknown) =>
    handleMessage(message as BackgroundRequest),
  );
});
