import { defineConfig } from "vite";

// BASE_PATH=/defuse on GitHub Pages. PUBLIC_CONVEX_URL empty = sample mode.
const base = (process.env.BASE_PATH ?? "").replace(/\/?$/, "/");
export default defineConfig({
  root: __dirname,
  base,
  envPrefix: "PUBLIC_",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
  build: { outDir: "../site", emptyOutDir: true, target: "es2020" },
});
