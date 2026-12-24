import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// The example app, used for local development and the Playwright tests.
export default defineConfig({
  plugins: [react()],
  root: "examples",
  build: { outDir: "../dist-example", emptyOutDir: true },
  resolve: {
    alias: { "react-xword": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { port: 5173, strictPort: true },
});
