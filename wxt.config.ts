import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  manifestVersion: 3,
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "extension-testownik",
    description: "Import quizzes and study content from supported web apps into Testownik.",
    minimum_chrome_version: "119",
    permissions: ["storage", "identity", "activeTab", "scripting"],
    host_permissions: [
      "https://notebooklm.google.com/*",
      "https://*.scf.usercontent.goog/*",
      "https://api.testownik.solvro.pl/*",
      "https://testownik.solvro.pl/*",
      "http://localhost:8000/*",
      "http://localhost:3000/*",
    ],
    action: {
      default_title: "Testownik",
    },
    web_accessible_resources: [
      {
        resources: ["content-scripts/*.css", "assets/*"],
        matches: [
          "https://notebooklm.google.com/*",
          "https://*.scf.usercontent.goog/*",
        ],
      },
    ],
  },
});
