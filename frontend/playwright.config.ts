import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const python = process.env.TASTERA_PYTHON ?? "python";
const chrome = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const backendApi = "http://127.0.0.1:8101";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5181",
    trace: "retain-on-failure",
    launchOptions: chrome ? { executablePath: chrome } : {},
  },
  webServer: [
    {
      command: `"${python}" ../frontend/e2e/serve_backend.py`,
      cwd: fileURLToPath(new URL("../backend/", import.meta.url)),
      url: `${backendApi}/ready`,
      env: { PYTHONPATH: "." },
      timeout: 60_000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5181 --strictPort",
      url: "http://127.0.0.1:5181",
      env: { VITE_API_BASE_URL: "/api/v1", TASTERA_DEV_API_ORIGIN: backendApi },
      timeout: 60_000,
    },
  ],
});
