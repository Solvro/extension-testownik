<!-- README template: Solvro/pm-testownik/docs/readme/template.md -->

<p align="center">
  <a href="https://testownik.solvro.pl">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Solvro/pm-testownik/main/docs/readme/logo-full-dark.svg">
      <img src="https://raw.githubusercontent.com/Solvro/pm-testownik/main/docs/readme/logo-full.svg" width="285" alt="Testownik">
    </picture>
  </a>
</p>

<h1 align="center">Browser extension</h1>

<p align="center">A Chrome extension for importing NotebookLM quizzes into Testownik.</p>

<p align="center">
  <a href="https://testownik.solvro.pl">Open Testownik</a> ·
  <a href="https://github.com/Solvro/web-testownik">Web app repository</a>
</p>

> [!WARNING]
> **This project is abandoned.** We no longer develop or maintain the extension, and it may stop working when NotebookLM or the Testownik API changes. The code stays here for reference. For anything related to Testownik, use the [web app repository](https://github.com/Solvro/web-testownik).

## <img src="https://raw.githubusercontent.com/Solvro/pm-testownik/main/docs/readme/book-open.svg" alt=""> How it works

The extension adds a "Dodaj do Testownika" button to quizzes in NotebookLM. Clicking it reads the quiz, signs the user in through OAuth if needed, and creates the quiz in Testownik with its questions marked as AI-generated.

| Path                                                 | Purpose                                                                    |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| [`src/sources/notebooklm`](./src/sources/notebooklm) | Finds the quiz in NotebookLM and converts it to the Testownik format.      |
| [`src/entrypoints`](./src/entrypoints)               | Contains the content scripts, toolbar popup and background service worker. |
| [`src/lib`](./src/lib)                               | Handles OAuth, API requests and adding the button to the page.             |

It is built with WXT, React, TypeScript and Tailwind CSS.

## <img src="https://raw.githubusercontent.com/Solvro/pm-testownik/main/docs/readme/terminal.svg" alt=""> Running the code

These steps are kept for reference and are no longer tested. You need **Node.js 24** and **pnpm 11**. The exact pnpm version is set in [package.json](./package.json).

```bash
git clone https://github.com/Solvro/extension-testownik.git
cd extension-testownik
pnpm install
cp .env.example .env
```

In the [backend](https://github.com/Solvro/backend-testownik), create a public OAuth application that uses the authorization code grant and the `quizzes:write` scope. Set its redirect URI to `https://<EXTENSION_ID>.chromiumapp.org/` and add `chrome-extension://<EXTENSION_ID>` to `CORS_ALLOWED_ORIGINS`. Then set the API address, frontend address and OAuth client ID in `.env`.

```bash
pnpm build
```

Open `chrome://extensions`, turn on developer mode and load the unpacked extension from `.output/chrome-mv3`.

---

<p align="center">
  <a href="https://github.com/Solvro/web-testownik">Web</a> ·
  <a href="https://github.com/Solvro/mobile-testownik">Mobile</a> ·
  <a href="https://github.com/Solvro/backend-testownik">Backend</a> ·
  <a href="https://github.com/Solvro/emails-testownik">Emails</a> ·
  <a href="https://github.com/Solvro/pm-testownik">Project Management</a> ·
  <a href="https://github.com/Solvro/script-testownik-converter">Converter</a> ·
  <strong>Extension</strong>
</p>

<p align="center">
  <a href="https://solvro.pwr.edu.pl/"><img src="https://raw.githubusercontent.com/Solvro/pm-testownik/main/docs/readme/powered-by-solvro.svg" alt="Powered by KN Solvro"></a><br>
  Wrocław University of Science and Technology · <a href="mailto:testownik@solvro.pl">testownik@solvro.pl</a>
</p>
