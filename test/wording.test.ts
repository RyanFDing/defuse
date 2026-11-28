// Claims the product must never make, checked across every file that ends up in front of someone (PRO-BAR B1).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const roots = ["web/src", "web/index.html", "src/agent/words.ts", "launch/deck/index.html", "README.md"];
function files(p: string): string[] {
  return statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => files(join(p, f))) : [p];
}
const all = roots.flatMap(files).map((f) => [f, readFileSync(f, "utf8")] as const);

describe("words the build never says", () => {
  it("never promises that nobody sees answers: the operator can (PRO-BAR B1)", () => {
    for (const [f, text] of all) expect(text, f).not.toMatch(/nobody (sees|can see) (your|the) answers|no one (sees|can see) (your|the) answers/i);
  });
  it("never says 'only you see' outside the About page, which names the operator (PSYCH-LATE-LINES 6)", () => {
    for (const [f, text] of all.filter(([f]) => f.startsWith("web/src") || f.startsWith("src/")).filter(([f]) => !f.endsWith("About.tsx"))) expect(text, f).not.toMatch(/only you (can )?see/i);
  });
  it("never calls a place safe, or the product anonymous or encrypted", () => {
    for (const [f, text] of all.filter(([f]) => !f.endsWith(".md"))) expect(text, f).not.toMatch(/\b(allergy-safe|safe for you|anonymous|end-to-end encrypt\w*)\b/i);
  });
});
