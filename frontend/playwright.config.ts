import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: { baseURL: "http://127.0.0.1:8138", channel: "chrome" },
  webServer: {
    command: "HeatShift.cmd --test",
    cwd: "..",
    url: "http://127.0.0.1:8138",
    timeout: 20000,
  },
});
