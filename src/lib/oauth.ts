import { getRuntimeConfig } from "@/lib/config";
import type { AuthState } from "@/types/testownik";

const TOKEN_STORAGE_KEY = "testownik.oauthToken";
const REFRESH_EARLY_MS = 60_000;
const OAUTH_SCOPE = "quizzes:write";

export interface StoredOAuthToken {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  scope: string;
  token_type?: string;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
  token_type?: string;
}

export class AuthRequiredError extends Error {
  constructor(message = "Sign in to Testownik is required.") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

function oauthCallbackErrorMessage(callback: URL): string {
  const error = callback.searchParams.get("error");
  const description = callback.searchParams.get("error_description");
  if (description !== null && description.trim().length > 0) {
    return description;
  }
  if (error === "invalid_request") {
    return "Nieprawidłowe żądanie OAuth. Sprawdź client_id i redirect URI aplikacji.";
  }
  return error ?? "OAuth flow failed.";
}

let refreshPromise: Promise<StoredOAuthToken> | null = null;

function base64Url(bytes: ArrayBuffer | Uint8Array): string {
  const array = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  array.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function randomBase64Url(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

async function sha256(value: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
}

async function createPkcePair() {
  const verifier = randomBase64Url(32);
  const challenge = base64Url(await sha256(verifier));
  return { verifier, challenge };
}

function assertClientConfigured() {
  if (getRuntimeConfig().oauthClientId.length === 0) {
    throw new Error("Missing VITE_TESTOWNIK_OAUTH_CLIENT_ID for this environment.");
  }
}

function tokenFromResponse(
  response: TokenResponse,
  previousRefreshToken?: string,
): StoredOAuthToken {
  const refreshToken = response.refresh_token ?? previousRefreshToken;
  if (!refreshToken) {
    throw new Error("Token response did not include a refresh token.");
  }

  return {
    access_token: response.access_token,
    refresh_token: refreshToken,
    expires_at: Date.now() + response.expires_in * 1000,
    scope: response.scope ?? OAUTH_SCOPE,
    token_type: response.token_type,
  };
}

async function tokenRequest(
  body: URLSearchParams,
): Promise<TokenResponse> {
  const response = await fetch(`${getRuntimeConfig().apiBaseUrl}/api/oauth/token/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const data = (await response.json().catch(() => ({}))) as
    | TokenResponse
    | { error?: string; error_description?: string };

  if (!response.ok) {
    const error = "error" in data ? data.error : undefined;
    const description =
      "error_description" in data ? data.error_description : undefined;
    if (error === "invalid_grant") {
      await clearStoredToken();
      throw new AuthRequiredError(description ?? "OAuth session expired.");
    }
    throw new Error(description ?? error ?? `OAuth request failed (${response.status})`);
  }

  return data as TokenResponse;
}

export async function getStoredToken(): Promise<StoredOAuthToken | null> {
  const data = await browser.storage.local.get(TOKEN_STORAGE_KEY);
  const token = data[TOKEN_STORAGE_KEY] as StoredOAuthToken | undefined;
  return token ?? null;
}

export async function storeToken(token: StoredOAuthToken): Promise<void> {
  await browser.storage.local.set({ [TOKEN_STORAGE_KEY]: token });
}

export async function clearStoredToken(): Promise<void> {
  await browser.storage.local.remove(TOKEN_STORAGE_KEY);
}

export async function getAuthState(): Promise<AuthState> {
  const token = await getStoredToken();
  return {
    isAuthenticated: token !== null,
    expiresAt: token?.expires_at ?? null,
    scope: token?.scope ?? "",
  };
}

export async function refreshToken(force = false): Promise<StoredOAuthToken> {
  const existing = await getStoredToken();
  if (existing === null) {
    throw new AuthRequiredError();
  }

  if (!force && existing.expires_at > Date.now() + REFRESH_EARLY_MS) {
    return existing;
  }

  if (refreshPromise !== null) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    assertClientConfigured();
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: existing.refresh_token,
      client_id: getRuntimeConfig().oauthClientId,
    });
    const response = await tokenRequest(body);
    const nextToken = tokenFromResponse(response, existing.refresh_token);
    await storeToken(nextToken);
    return nextToken;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export async function getValidToken(): Promise<StoredOAuthToken> {
  return refreshToken(false);
}

export async function login(): Promise<AuthState> {
  assertClientConfigured();

  const redirectUri = browser.identity.getRedirectURL();
  const state = randomBase64Url(24);
  const { verifier, challenge } = await createPkcePair();
  const authorizeUrl = new URL(`${getRuntimeConfig().frontendUrl}/oauth/authorize`);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", getRuntimeConfig().oauthClientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", OAUTH_SCOPE);
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("code_challenge", challenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");

  const callbackUrl = await browser.identity.launchWebAuthFlow({
    url: authorizeUrl.toString(),
    interactive: true,
  });

  if (!callbackUrl) {
    throw new AuthRequiredError("OAuth flow was cancelled.");
  }

  const callback = new URL(callbackUrl);
  const returnedState = callback.searchParams.get("state");
  if (returnedState !== state) {
    throw new Error("OAuth state mismatch.");
  }

  const error = callback.searchParams.get("error");
  if (error !== null) {
    throw new AuthRequiredError(oauthCallbackErrorMessage(callback));
  }

  const code = callback.searchParams.get("code");
  if (code === null) {
    throw new Error("OAuth callback did not include an authorization code.");
  }

  const response = await tokenRequest(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: getRuntimeConfig().oauthClientId,
      code_verifier: verifier,
    }),
  );
  await storeToken(tokenFromResponse(response));
  return getAuthState();
}

export async function logout(): Promise<void> {
  const token = await getStoredToken();
  await clearStoredToken();

  if (token === null) {
    return;
  }

  const config = getRuntimeConfig();
  if (config.oauthClientId.length === 0) {
    return;
  }

  await fetch(`${config.apiBaseUrl}/api/oauth/revoke_token/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      token: token.refresh_token,
      client_id: config.oauthClientId,
    }),
  }).catch(() => undefined);
}
