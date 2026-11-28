// Publishes the pitch deck with the site: launch/deck -> site/launch/deck. VERDICT.md and the scripts stay in the repo only.
import { cpSync, existsSync } from "node:fs";
const from = new URL("../launch/deck/", import.meta.url);
if (existsSync(from)) cpSync(from, new URL("../site/launch/deck/", import.meta.url), { recursive: true });
