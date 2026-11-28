import { defineConfig } from "vite";
// Bundles the Mac runner into one Node file: npm run build:mac → imessage/mac/dist/run.js
export default defineConfig({
  root: __dirname,
  build: { ssr: "run.ts", outDir: "dist", emptyOutDir: true, target: "node22", rollupOptions: { output: { entryFileNames: "run.js" } } },
  ssr: { noExternal: true },
});
