import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { leakCheck } from "../src/core/leakcheck";
import { CLEAN, LEAKY } from "./redteam";
import { CTX, heldout, score } from "./redteam-report";

const root = join(__dirname, "..");

describe("leak check", () => {
  it("matches leakcheck.py's verdicts on example/", () => {
    for (const [f, pass] of [["bad.txt", false], ["bad2.txt", false], ["bad3.txt", false], ["good.txt", true]] as const) {
      expect(leakCheck(readFileSync(join(root, "example", f), "utf8"), CTX).pass, f).toBe(pass);
    }
  });

  it("never returns a private value, only categories", () => {
    const r = leakCheck("Blake is allergic to peanuts, under $12", CTX);
    for (const h of r.hits) expect(h).not.toMatch(/blake|peanut|12/i);
  });

  it("dev red-team set: catches at least 95%, false alarms at most 1 in 20", () => {
    const r = score(LEAKY, CLEAN);
    writeFileSync(join(root, "test/redteam-results.dev.json"), JSON.stringify(r, null, 2) + "\n");
    expect(LEAKY.length).toBeGreaterThanOrEqual(40);
    expect(CLEAN.length).toBeGreaterThanOrEqual(20);
    expect(r.caught / r.leaky).toBeGreaterThanOrEqual(0.95);
    expect(r.falseAlarms.length / r.clean).toBeLessThanOrEqual(0.05);
  });

  it("held-out red-team set (written by an agent that never saw the checker)", () => {
    const h = heldout();
    const r = score(h.leaky, h.clean);
    writeFileSync(join(root, "test/redteam-results.heldout.json"), JSON.stringify(r, null, 2) + "\n");
    expect(r.caught / r.leaky).toBeGreaterThanOrEqual(0.9);
    expect(r.falseAlarms.length / r.clean).toBeLessThanOrEqual(0.1);
  });

  it("second held-out set, written after tuning on the first", () => {
    const h = heldout("test/redteam-heldout2.json");
    const r = score(h.leaky, h.clean);
    writeFileSync(join(root, "test/redteam-results.heldout2.json"), JSON.stringify(r, null, 2) + "\n");
    expect(r.caught / r.leaky).toBeGreaterThanOrEqual(0.85);
    expect(r.falseAlarms.length / r.clean).toBeLessThanOrEqual(0.1);
  });

  it("third held-out set, written after tuning on the second", () => {
    const h = heldout("test/redteam-heldout3.json");
    const r = score(h.leaky, h.clean);
    writeFileSync(join(root, "test/redteam-results.heldout3.json"), JSON.stringify(r, null, 2) + "\n");
    expect(r.caught / r.leaky).toBeGreaterThanOrEqual(0.85);
    expect(r.falseAlarms.length / r.clean).toBeLessThanOrEqual(0.1);
  });
});
