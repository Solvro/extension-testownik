import { watchSourceButtonMount } from "@/lib/dom";
import {
  dispatchNotebookLmStateChanged,
  notebookLmSourceAdapter,
} from "@/sources/notebooklm/adapter";
import { findNotebookLmFeedbackRow } from "@/sources/notebooklm/footer";
import { isNotebookLmQuizPayload } from "@/sources/notebooklm/mapping";
import type {
  NotebookLmQuizPayload,
  QuizDataMessage,
} from "@/sources/notebooklm/types";
import type { SourceSnapshot } from "@/sources/types";

type QuizSnapshot = SourceSnapshot<NotebookLmQuizPayload>;

let latestPayload: NotebookLmQuizPayload | null = null;
let latestTitle: string | null = null;
let detectedAt: number | null = null;

function isScfUserContentOrigin(origin: string): boolean {
  try {
    return new URL(origin).hostname.endsWith(".scf.usercontent.goog");
  } catch {
    return false;
  }
}

function cleanTitle(value: string | null | undefined): string | null {
  const title = value
    ?.replace(/\s+-\s+NotebookLM\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return title && title.length > 0 ? title : null;
}

function visibleRawText(element: HTMLElement): string | null {
  const style = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  if (
    rect.width === 0 ||
    rect.height === 0 ||
    style.display === "none" ||
    style.visibility === "hidden"
  ) {
    return null;
  }

  const text = element.innerText || element.textContent || "";
  return text.trim().length > 0 ? text : null;
}

function visibleText(element: HTMLElement): string | null {
  return cleanTitle(visibleRawText(element));
}

function isBadTitle(value: string): boolean {
  if (/^[a-z]+(?:_[a-z]+)+$/.test(value)) {
    return true;
  }

  return /^(sources|chat|studio|app|studio\s*[›>]\s*app|studio\s+app|settings|analytics|share|profil|profile|view \d+ sources)$/i.test(
    value,
  );
}

function isPlausibleArtifactTitle(value: string | null): value is string {
  return value !== null && value.length <= 120 && !isBadTitle(value);
}

function titleFromLines(container: HTMLElement): string | null {
  const text = visibleRawText(container);
  if (text === null) {
    return null;
  }

  const lines = text
    .split(/\n+/)
    .map((line) => cleanTitle(line))
    .filter((line): line is string => isPlausibleArtifactTitle(line));

  return (
    lines.find((line) => /\bquiz\b/i.test(line)) ??
    lines.find((line) => !/^view \d+/i.test(line)) ??
    null
  );
}

function describedByText(element: HTMLElement): string | null {
  const ids = element.getAttribute("aria-describedby")?.split(/\s+/) ?? [];
  for (const id of ids) {
    const description = document.getElementById(id);
    const text = cleanTitle(description?.textContent);
    if (isPlausibleArtifactTitle(text)) {
      return text;
    }
  }

  return null;
}

function elementTitleCandidate(element: HTMLElement): string | null {
  if (element instanceof HTMLInputElement) {
    const value =
      cleanTitle(element.value) ??
      cleanTitle(element.getAttribute("value")) ??
      describedByText(element);
    return isPlausibleArtifactTitle(value) ? value : null;
  }

  const text = visibleText(element);
  return isPlausibleArtifactTitle(text) ? text : null;
}

function findArtifactRegion(): HTMLElement | null {
  const footer =
    document.querySelector<HTMLElement>(".artifact-footer") ??
    document
      .querySelector<HTMLElement>(
        "button[aria-label='Good content rating'],button[aria-label='Bad content rating']",
      )
      ?.closest<HTMLElement>(".artifact-footer");

  let current = footer?.parentElement ?? null;
  for (let depth = 0; current !== null && depth < 10; depth += 1) {
    const text = visibleText(current) ?? "";
    if (
      current.querySelector("iframe") !== null ||
      (/\bstudio\b/i.test(text) && /\bapp\b/i.test(text)) ||
      /\bquiz\b/i.test(text)
    ) {
      return current;
    }
    current = current.parentElement;
  }

  return null;
}

function titleFromSelectors(root: ParentNode): string | null {
  const selectors = [
    "input[aria-label='Artifact title']",
    "input.artifact-title",
    "[data-testid*='artifact'][data-testid*='title']",
    "[class*='artifact'][class*='title']",
    "[class*='title']",
    "h1",
    "h2",
    "h3",
    "[role='heading']",
  ];

  const candidates: string[] = [];

  for (const selector of selectors) {
    const elements = Array.from(root.querySelectorAll<HTMLElement>(selector));
    for (const element of elements) {
      const text = elementTitleCandidate(element);
      if (text !== null) {
        candidates.push(text);
      }
    }
  }

  return candidates.find((candidate) => /\bquiz\b/i.test(candidate)) ?? null;
}

function readArtifactTitle(): string | null {
  const artifactRegion = findArtifactRegion();
  if (artifactRegion !== null) {
    const artifactTitle =
      titleFromSelectors(artifactRegion) ?? titleFromLines(artifactRegion);
    if (artifactTitle !== null) {
      return artifactTitle;
    }
  }

  const documentTitle = cleanTitle(document.title);
  return isPlausibleArtifactTitle(documentTitle)
    ? documentTitle
    : "Quiz z NotebookLM";
}

function readDataAppData(raw: string | null): NotebookLmQuizPayload | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    return isNotebookLmQuizPayload(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function scanHostDomFallback(): boolean {
  const dataElement = document.querySelector<HTMLElement>("[data-app-data]");
  const fromDataAttr = readDataAppData(dataElement?.getAttribute("data-app-data") ?? null);
  if (fromDataAttr !== null) {
    latestPayload = fromDataAttr;
    latestTitle = readArtifactTitle();
    detectedAt = Date.now();
    dispatchNotebookLmStateChanged();
    return true;
  }

  const srcdocFrames = Array.from(document.querySelectorAll<HTMLIFrameElement>("iframe[srcdoc]"));
  for (const frame of srcdocFrames) {
    const srcdoc = frame.getAttribute("srcdoc");
    if (!srcdoc?.includes("data-app-data")) {
      continue;
    }
    const parsed = new DOMParser().parseFromString(srcdoc, "text/html");
    const appRoot = parsed.querySelector<HTMLElement>("app-root[data-app-data]");
    const payload = readDataAppData(appRoot?.getAttribute("data-app-data") ?? null);
    if (payload !== null) {
      latestPayload = payload;
      latestTitle = readArtifactTitle();
      detectedAt = Date.now();
      dispatchNotebookLmStateChanged();
      return true;
    }
  }

  return false;
}

function handleQuizMessage(event: MessageEvent) {
  if (!isScfUserContentOrigin(event.origin)) {
    return;
  }

  const data = event.data as Partial<QuizDataMessage> | undefined;
  if (
    data?.source !== "testownik-ext" ||
    data.type !== "QUIZ_DATA" ||
    !isNotebookLmQuizPayload(data.payload)
  ) {
    return;
  }

  latestPayload = data.payload;
  latestTitle = readArtifactTitle();
  detectedAt = Date.now();
  dispatchNotebookLmStateChanged();
  console.debug(
    "[Testownik] NotebookLM quiz detected",
    latestPayload.quiz.length,
  );
}

function getSnapshot(): QuizSnapshot {
  return {
    payload: latestPayload,
    title: latestTitle,
    detectedAt,
  };
}

export default defineContentScript({
  matches: ["https://notebooklm.google.com/*"],
  allFrames: false,
  runAt: "document_idle",
  main(ctx) {
    ctx.addEventListener(window, "message", handleQuizMessage);
    const stopFooterMount = watchSourceButtonMount({
      ctx,
      source: notebookLmSourceAdapter,
      getSnapshot,
      findMountTarget: findNotebookLmFeedbackRow,
    });
    scanHostDomFallback();

    const observer = new MutationObserver(() => {
      if (latestPayload === null) {
        scanHostDomFallback();
      } else {
        latestTitle = readArtifactTitle();
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-app-data", "aria-label"],
    });

    ctx.onInvalidated(() => {
      stopFooterMount();
      observer.disconnect();
    });
  },
});
