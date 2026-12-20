import { cpSync, mkdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * E2E tests run the production build against a throwaway copy of the data,
 * so adding, editing and deleting skills never touches the real library.
 * Run `npm run build` first.
 */
const DATA_DIR = path.join(os.tmpdir(), "quiver-e2e-data");
if (!process.env.TEST_WORKER_INDEX) {
  rmSync(DATA_DIR, { recursive: true, force: true });
  mkdirSync(DATA_DIR, { recursive: true });
  for (const dir of ["skills", "discovery", "data"]) cpSync(path.join(__dirname, dir), path.join(DATA_DIR, dir), { recursive: true });
}

const PORT = 3200;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/skills`,
    env: { QUIVER_DATA_DIR: DATA_DIR },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
