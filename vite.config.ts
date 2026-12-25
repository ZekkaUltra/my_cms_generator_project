import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { apiDevPlugin } from "./server/dev/apiDevPlugin.js";

export default defineConfig({
  plugins: [react(), apiDevPlugin()],
  resolve: {
    alias: {
      // Lets you write `import { Button } from "@/shared/ui/Button"`
      // instead of long relative paths like "../../../shared/ui/Button".
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
