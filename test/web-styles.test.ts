// Keeps web/src/styles.css on the PRO-BAR Part 2 design tokens (lane D5): every text size, spacing value and
// radius is on the scale, so a later edit can't quietly bring back 13.9px text or a 22px corner.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../web/src/styles.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const decls = [...css.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)/g)].map((m) => ({ prop: m[1], value: m[2].trim() }));
const of = (...props: string[]) => decls.filter((d) => props.includes(d.prop));
const lengths = (v: string) => [...v.replace(/var\([^)]*\)|calc\([^)]*\)|env\([^)]*\)|min\([^)]*\)|url\([^)]*\)/g, "").matchAll(/(-?\d*\.?\d+)(px|rem)\b/g)].map((m) => Math.abs(Number(m[1]) * (m[2] === "rem" ? 16 : 1)));

describe("web styles stay on the design tokens", () => {
  it("text sizes use a type token (or the wordmark's 1.3rem, or a token-sized px value)", () => {
    const ok = new Set(["13px", "15px", "17px", "19px", "24px", "34px", "1.3rem" /* wordmark */, "inherit"]);
    const bad = of("font-size").filter((d) => !d.value.startsWith("var(--t-") && !ok.has(d.value));
    expect(bad).toEqual([]);
  });

  it("the type tokens are the PRO-BAR scale: 44 (wide) / 34 / 24 / 19 / 17 / 15 / 13 px", () => {
    const tok = Object.fromEntries([...css.matchAll(/--t-([a-z-]+):\s*([\d.]+)rem/g)].map((m) => [m[1], Math.round(Number(m[2]) * 16)]));
    expect(tok).toMatchObject({ "display-lg": 44, display: 34, title: 24, heading: 19, body: 17, label: 15, caption: 13 });
  });

  it("weights are 400, 600 or 700 (800 only for the wordmark)", () => {
    const weights = of("font-weight").map((d) => d.value);
    expect(weights.filter((w) => !["400", "600", "700", "800"].includes(w))).toEqual([]);
    expect(weights.filter((w) => w === "800")).toHaveLength(1);
  });

  it("padding, margins and gaps are on the 4 · 8 · 12 · 16 · 24 · 32 · 48 grid", () => {
    const grid = new Set([0, 4, 8, 12, 16, 24, 32, 48]);
    // 1px/2px nudges for borders and checkbox alignment are allowed; nothing else off the grid.
    const bad = of("padding", "padding-top", "padding-bottom", "padding-left", "padding-right", "padding-inline", "padding-block",
      "margin", "margin-top", "margin-bottom", "margin-left", "margin-right", "margin-inline", "gap", "row-gap", "column-gap")
      .filter((d) => lengths(d.value).some((n) => !grid.has(n) && n > 2));
    expect(bad).toEqual([]);
  });

  it("radii are 8 · 12 · 16 · 999 (or the radius tokens)", () => {
    const bad = of("border-radius").filter((d) => !/^var\(--(radius|r-sm|r-md)\)$/.test(d.value) && lengths(d.value).some((n) => ![0, 8, 12, 16, 999].includes(n)));
    expect(bad).toEqual([]);
  });

  it("places never animate out: no exit or collapse animation on the list (PRO-BAR B2)", () => {
    expect(css).not.toMatch(/\.option[^{]*\{[^}]*animation/);
    expect(css).not.toMatch(/\.options[^{]*\{[^}]*(animation|transition)/);
  });

  it("reduced motion turns off movement", () => {
    const rm = css.slice(css.indexOf("prefers-reduced-motion"));
    expect(rm).toMatch(/\.card\.final\s*\{\s*animation:\s*fade/);
    expect(rm).toMatch(/transform:\s*none/);
  });
});
