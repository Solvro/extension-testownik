const GOOD_CONTENT_PATTERN =
  /\bgood content\b|dobra treść|dobry content|przydatn|pozytyw/i;
const BAD_CONTENT_PATTERN =
  /\bbad content\b|zła treść|zla treść|zły content|zly content|nieprzydatn|negatyw/i;

function controlText(element: Element): string {
  return [
    element.getAttribute("aria-label"),
    element.getAttribute("title"),
    element.textContent,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function isVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.display !== "none" &&
    style.visibility !== "hidden"
  );
}

function isGoodContentControl(element: HTMLElement): boolean {
  return GOOD_CONTENT_PATTERN.test(controlText(element));
}

function isBadContentControl(element: HTMLElement): boolean {
  return BAD_CONTENT_PATTERN.test(controlText(element));
}

function findControls(
  predicate: (element: HTMLElement) => boolean,
): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>("button,[role='button']"),
  ).filter(
    (element) =>
      !element.closest("extension-testownik-button") &&
      !element.closest("[data-testownik-injected='true']") &&
      isVisible(element) &&
      predicate(element),
  );
}

function commonAncestor(a: HTMLElement, b: HTMLElement): HTMLElement | null {
  let current: HTMLElement | null = a.parentElement;

  while (current !== null && current !== document.body) {
    if (current.contains(b)) {
      return current;
    }
    current = current.parentElement;
  }

  return null;
}

function looksLikeFeedbackRow(element: HTMLElement): boolean {
  const controls = Array.from(
    element.querySelectorAll<HTMLElement>("button,[role='button']"),
  ).filter((control) => !control.closest("extension-testownik-button"));

  return (
    controls.some(isGoodContentControl) &&
    controls.some(isBadContentControl) &&
    isVisible(element)
  );
}

function candidateScore(element: HTMLElement): number {
  const rect = element.getBoundingClientRect();
  let score = (rect.left / Math.max(window.innerWidth, 1)) * 10;
  let current: HTMLElement | null = element;

  for (let depth = 0; current !== null && depth < 8; depth += 1) {
    const text = (current.innerText || current.textContent || "")
      .replace(/\s+/g, " ")
      .slice(0, 2000);

    if (current.querySelector("iframe")) {
      score += 120 - depth * 8;
    }
    if (/studio/i.test(text) && /\bapp\b/i.test(text)) {
      score += 70 - depth * 5;
    }
    if (/quiz/i.test(text)) {
      score += 35 - depth * 3;
    }
    if (/\bchat\b/i.test(text)) {
      score -= 35 - depth * 3;
    }

    current = current.parentElement;
  }

  return score;
}

export function findNotebookLmFeedbackRow(): HTMLElement | null {
  const goodControls = findControls(isGoodContentControl);
  const badControls = findControls(isBadContentControl);
  const candidates = new Set<HTMLElement>();

  for (const goodControl of goodControls) {
    for (const badControl of badControls) {
      const ancestor = commonAncestor(goodControl, badControl);
      if (ancestor !== null && looksLikeFeedbackRow(ancestor)) {
        candidates.add(ancestor);
      }
    }
  }

  return (
    Array.from(candidates).sort(
      (left, right) => candidateScore(right) - candidateScore(left),
    )[0] ?? null
  );
}
