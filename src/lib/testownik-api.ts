import type {
  TestownikCreateQuizBody,
  TestownikQuizResponse,
} from "@/types/testownik";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function responseMessage(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return response.statusText || `Request failed (${response.status})`;
  }

  const body = (await response.json().catch(() => null)) as unknown;
  if (body !== null && typeof body === "object") {
    const detail = (body as { detail?: unknown }).detail;
    const message = (body as { message?: unknown }).message;
    const error = (body as { error?: unknown }).error;
    const first = [detail, message, error].find(
      (value) => typeof value === "string" && value.trim().length > 0,
    );
    if (typeof first === "string") {
      return first;
    }
    return JSON.stringify(body);
  }

  return response.statusText || `Request failed (${response.status})`;
}

export async function postQuiz(
  apiBaseUrl: string,
  body: TestownikCreateQuizBody,
  accessToken: string,
): Promise<TestownikQuizResponse> {
  const response = await fetch(`${apiBaseUrl}/api/quizzes/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new ApiError(await responseMessage(response), response.status);
  }

  return (await response.json()) as TestownikQuizResponse;
}
