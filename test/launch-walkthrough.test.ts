// Lane D6: the self-playing demo (launch/walkthrough/index.html) must stay true to the product.
// It runs 90 seconds, every beat has a scene and a frame on disk, and every on-screen string it quotes still exists in the app.
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const dir = join(root, "launch", "walkthrough");
const html = readFileSync(join(dir, "index.html"), "utf8");
const src = html.match(/const BEATS = (\[[\s\S]*?\n\]);/)?.[1];
const BEATS: [string, number, string, string, string?][] = src ? new Function(`return ${src}`)() : [];

const appText = (() => {
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|html)$/.test(f)) files.push(p); } };
  walk(join(root, "web", "src")); walk(join(root, "src", "agent"));
  return files.map((f) => readFileSync(f, "utf8")).join("\n").replace(/[‘’]/g, "'");
})();

describe("demo walkthrough", () => {
  it("has beats that add up to 90 seconds", () => {
    expect(BEATS.length).toBeGreaterThan(5);
    expect(BEATS.reduce((s, b) => s + b[1], 0)).toBe(90);
  });

  it("shows a scene that exists for every beat, and every frame is on disk", () => {
    const ids = [...html.matchAll(/class="scene" data-id="([^"]+)"/g)].map((m) => m[1]);
    for (const [id] of BEATS) expect(ids).toContain(id);
    for (const [, img] of html.matchAll(/src="(img\/[^"]+)"/g)) expect(existsSync(join(dir, img)), img).toBe(true);
  });

  it("quotes only on-screen text that the app still shows", () => {
    const quoted = BEATS.flatMap((b) => [...b[3].matchAll(/“([^”]+)”/g)].map((m) => m[1]));
    expect(quoted.length).toBeGreaterThan(3);
    for (const q of quoted) {
      const text = q.replace(/[‘’]/g, "'").replace(/[.]$/, "");
      expect(appText.includes(text), `"${text}" is not in web/src or src/agent`).toBe(true);
    }
  });

  it("keeps captions short enough to read in their slot (at most 3.3 words a second)", () => {
    for (const [id, secs, said, , label] of BEATS) { const say = said || label; if (say) expect(say.split(/\s+/).length / secs, id).toBeLessThanOrEqual(3.3); }
  });
});

describe("demo script part A", () => {
  it("says the same lines as the walkthrough", () => {
    const demo = readFileSync(join(root, "launch", "DEMO.md"), "utf8");
    for (const [, , say] of BEATS) if (say) expect(demo.includes(`"${say}"`), say).toBe(true);
  });
});
