// Publishes the pitch deck and the self-playing demo walkthrough with the site: launch/deck -> site/launch/deck, launch/walkthrough -> site/launch/walkthrough. VERDICT.md and the scripts stay in the repo only.
import { cpSync, existsSync } from "node:fs";
for (const dir of ["deck", "walkthrough"]) {
  const from = new URL(`../launch/${dir}/`, import.meta.url);
  if (existsSync(from)) cpSync(from, new URL(`../site/launch/${dir}/`, import.meta.url), { recursive: true, filter: (src) => !src.endsWith(".mjs") });
}
