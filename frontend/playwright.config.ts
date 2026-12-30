import { defineConfig } from "@playwright/test";
const services = process.env.HEATSHIFT_TEST_ORIGIN;
export default defineConfig({
  use: { baseURL: services || "http://127.0.0.1:8138", channel: "chrome" },
  webServer: services
    ? undefined
    : {
        command: "HeatShift.cmd --test",
        cwd: "..",
        url: "http://127.0.0.1:8138",
        timeout: 20000,
      },
});
