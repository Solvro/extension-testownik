export interface TestownikRuntimeConfig {
  apiBaseUrl: string;
  frontendUrl: string;
  oauthClientId: string;
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function envValue(name: string): string {
  return (import.meta.env[name] as string | undefined)?.trim() ?? "";
}

export function getRuntimeConfig(): TestownikRuntimeConfig {
  const apiBaseUrl = envValue("VITE_TESTOWNIK_API_BASE_URL");
  const frontendUrl = envValue("VITE_TESTOWNIK_FRONTEND_URL");
  const oauthClientId = envValue("VITE_TESTOWNIK_OAUTH_CLIENT_ID");

  return {
    apiBaseUrl: trimTrailingSlash(apiBaseUrl || "http://localhost:8000"),
    frontendUrl: trimTrailingSlash(frontendUrl || "http://localhost:3000"),
    oauthClientId,
  };
}

export function getQuizUrl(quizId: string): string {
  return `${getRuntimeConfig().frontendUrl}/quiz/${quizId}`;
}
