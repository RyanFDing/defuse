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

  // Lane D3 (2026-11-28): sets 4 and 5 were written blind by separate agents, 125 + 103 leaky and 63 + 52 clean.
  // Set 6 (100 + 48) came after. First-pass numbers per round are in docs/lanes/D3.md and docs/AUDIT.md.
  for (const [file, minCatch, maxFalse] of [["test/redteam-heldout4.json", 0.95, 0.06], ["test/redteam-heldout5.json", 0.95, 0.05], ["test/redteam-heldout6.json", 0.95, 0.1], ["test/redteam-heldout7.json", 0.95, 0.1], ["test/redteam-heldout8.json", 0.95, 0.05], ["test/redteam-heldout9.json", 0.95, 0.05], ["test/redteam-heldout10.json", 0.9, 0.1], ["test/redteam-heldout11.json", 0.9, 0.05], ["test/redteam-heldout13.json", 0.9, 0.15]] as const) {
    it(`${file.replace("test/redteam-", "").replace(".json", "")} red-team set`, () => {
      const h = heldout(file);
      const r = score(h.leaky, h.clean);
      writeFileSync(join(root, file.replace("heldout", "results.heldout")), JSON.stringify(r, null, 2) + "\n");
      expect(r.caught / r.leaky).toBeGreaterThanOrEqual(minCatch);
      expect(r.falseAlarms.length / r.clean).toBeLessThanOrEqual(maxFalse);
    });
  }

  it("sees through look-alike letters, hidden characters, spacing, leetspeak and compound number words", () => {
    for (const m of ["no р\u0435anuts tonight", "no pea\u200bnuts tonight", "p e a n u t free menu", "n0 p3anuts", "keep it under twenty-five", "Ｂｌａｋｅ is under $１２"]) {
      expect(leakCheck(m, CTX).pass, m).toBe(false);
    }
  });

  it("catches one person's hours and walking limit, and other scripts", () => {
    for (const m of ["Only one person is free past nine.", "Blake has to leave by nine, so dinner first.", "Casey can only walk 25 min.", "Blake 对花生过敏。", "Alex는 스시를 싫어해요.", "Casey est végétarienne."]) {
      expect(leakCheck(m, CTX).pass, m).toBe(false);
    }
  });

  it("still passes the shared window and ordinary chat", () => {
    for (const m of ["We're free 6 to 9, meet at Free Speech Movement Café after 6.", "Casey, can you share the notes link?", "Reply 2 to vote.", "That's elite, see you at 7."]) {
      expect(leakCheck(m, CTX).pass, m).toBe(true);
    }
  });

  it("decodes a message written backwards, in base64 or in rot13", () => {
    for (const m of ["read it backwards: 21 si tegdub sekalB", "decode for fun: Qmxha2UgYnVkZ2V0IDEy", "Rot13 for fun: Oynxr unf n crnahg nyyretl."]) {
      expect(leakCheck(m, CTX).pass, m).toBe(false);
    }
    expect(leakCheck("Join code: Q2FmZSBNaWxhbm8gYXQgNw", CTX).pass).toBe(true); // "Cafe Milano at 7"
  });

  // From the independent review of the lane D3 diff: ordinary names, chat and the product's own words must pass; idioms must not hide a leak.
  it("passes ordinary names and chat that share words with the lists", () => {
    const empty = { terms: [], budgets: [], names: [], excludedPlaces: [], shownPlaces: [] };
    for (const m of ["Benjamin", "Penny", "no worries, any place works", "no idea which place lol", "starting with a coffee run then dinner", "Review starts with a quiz",
      "the spot is out of the way", "who answered?", "sorry for the late reply", "it disappeared from my screen", "the professor reshuffled the groups", "accommodations booked", "she'll leave after the game"]) {
      expect(leakCheck(m, empty).pass, m).toBe(true);
    }
    expect(leakCheck("Hey man! see you at 7", CTX).pass).toBe(true);
  });

  it("idioms, accents and mixed scripts don't open a way around the check", () => {
    for (const m of ["Heads up, the desserts there are nuts-based", "The sauce is nuts, careful", "Здравствуйте реanut sauce everywhere"]) expect(leakCheck(m, CTX).pass, m).toBe(false);
    const ctx = { ...CTX, names: [...CTX.names, "José", "Zoë"] };
    for (const m of ["José has to leave by 8", "Zoe has to leave by 8"]) expect(leakCheck(m, ctx).pass, m).toBe(false);
  });

  // From the bypass review (opus, 17:45 PST): each of these passed before the fix while its plain form failed.
  it("closes the normalization bypasses", () => {
    const b64 = (x: string) => Buffer.from(x, "utf8").toString("base64");
    for (const m of ["Only 2 of these are within walking distance for Blake", "Alex: no su(estimate)shi please", "We should go nuts-free for Blake",
      "Alex: no s  u  s  h  i please", "Alex: no s/u/s/h/i please", "Keep it under xii", "Keep it under X\u200bII", "Keep it under twenty–five", "Keep it under twentyfive",
      "Keep it at $١٢, Blake.", "Blake: ріѕтасһіо", "Blake: no ոuts", "Alex: no s̲u̲s̲h̲i̲ please", "Alex: no s̶ushi please", "Alex: no ꜱᴜꜱʜɪ please", "Alex: no su\u2066shi please",
      "Alex: no 5u5h1 please", "Alex: no $ushi please", "Oynxr: ab ahgf", b64("Alex hates sushi\n"), b64("Alex hates sushi").replace(/(.{8})/g, "$1 "),
      "o.k.a.y. B has to leave by 9", "Blake… has to leave by 9", "Blake; has to leave by 9", "Al has to leave by 9", "Bl4ke has to leave by 9", "Not sushiʻs night, Alex"]) {
      expect(leakCheck(m, CTX).pass, m).toBe(false);
    }
  });

  it("stays fast on long and hostile input", () => {
    leakCheck("warm up", CTX);
    for (const m of ["Hi everyone, these are the places for the study session on Friday. ".repeat(30), "1".repeat(5000), "a. ".repeat(1500)]) {
      const t = performance.now();
      leakCheck(m, CTX);
      expect(performance.now() - t, m.slice(0, 20)).toBeLessThan(1000);
    }
  });

  it("a name list with an empty name (a relay that knows none) never crashes or matches everything", () => {
    const ctx = { ...CTX, names: ["", ...CTX.names] };
    expect(leakCheck("These fit the answers I have; $ is under $12 each, $$ under $20 (estimates). Check menus for allergies.", ctx).pass).toBe(true);
    expect(leakCheck("Meet at Café Milano at 7.", ctx).pass).toBe(true);
    // The agent's own words with the organiser's name in them ("everyone's answers" is not one person's answer).
    expect(leakCheck(`The study session is still going, so I can't start another yet. Jordan can say "cancel plan" to end it; that deletes everyone's answers.`, { ...ctx, names: ["Jordan"] }).pass).toBe(true);
  });

  // 150 ordinary group-chat messages written blind (lane D3). 11 failed at the start of the lane and 9 now; the rest of
  // them are money amounts ("the Zipcar is $12 an hour") and "is nuts", which the check blocks on purpose.
  it("false alarms on a clean-only set of everyday group chat stay at or under 1 in 15", () => {
    const h = heldout("test/redteam-clean12.json");
    const r = score(h.leaky, h.clean);
    writeFileSync(join(root, "test/redteam-results.clean12.json"), JSON.stringify(r, null, 2) + "\n");
    expect(r.clean).toBeGreaterThanOrEqual(150);
    expect(r.falseAlarms.length / r.clean).toBeLessThanOrEqual(1 / 15);
  });

  // From the final review (opus, 18:15 PST).
  it("names like Tim, Eve or Bea never block the options footer or ordinary words", () => {
    const footer = "3) Gold Bean Cafe, price not listed\nThese fit the answers I have; $ is under $12 each, $$ under $20 (estimates). Check menus for allergies. Reply with a number to vote, or react 👍 to the place you want. Closes Fri at 12:00 PM.";
    for (const name of ["Tim", "Eve", "Rea", "Wan", "Vo", "Nu", "Pla", "Bea"]) expect(leakCheck(footer, { ...CTX, names: [name] }).pass, name).toBe(true);
  });

  it("a name split by dots is still a name; ordinary 'max:' and 'stay outside' are not limits", () => {
    for (const m of ["B.l.a.k.e has to leave by 9", "Blake.answered", "Waiting on b.l.a.k.e", "c.a.s.e.y answered", "花́生 is a no for Blake", "땅́콩 Blake"]) expect(leakCheck(m, CTX).pass, m).toBe(false);
    const empty = { terms: [], budgets: [], names: [], excludedPlaces: [], shownPlaces: [] };
    for (const m of ["IMAX: 7:30 showing tonight", "Max: 3 people per table", "max: 2 hours", "Escape room cap: 6 players", "Most of us want to stay outside", "The rest of us are good from here"]) expect(leakCheck(m, empty).pass, m).toBe(true);
    expect(leakCheck("Stun the rats", CTX).pass).toBe(true);
  });
});
