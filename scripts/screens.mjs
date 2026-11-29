// Saves the product's screens to docs/screens/ at 390x844 (phone) and 1280x800 (desktop), from the built site in sample mode.
// Usage: node scripts/serve-site.mjs & node scripts/screens.mjs [baseUrl]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.argv[2] ?? "http://localhost:4173/defuse/";
const out = new URL("../docs/screens/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

for (const [tag, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1280, height: 800 }]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: tag === "phone" ? 2 : 1, colorScheme: "light", reducedMotion: "reduce" }); // no shots caught mid-fade (1500-review m6)
  // Shoot what the live site shows: hide only the "no server" banner a sample-mode build adds (the sample page's own label stays).
  await ctx.addInitScript(() => addEventListener("DOMContentLoaded", () => {
    const st = document.createElement("style"); st.textContent = ".banner:not(.strong) { display: none !important; }"; document.head.append(st);
  }));
  const page = await ctx.newPage();
  // Simulator shots are cropped to the thread itself, not the page around it (1500-review m5).
  const thread = async (name) => { await page.waitForTimeout(600); await page.locator(tag === "phone" ? ".phone.active" : ".phones").screenshot({ path: `${out}${tag}-${name}.png` }); };
  const snap = async (name) => { await page.waitForTimeout(600); await page.screenshot({ path: `${out}${tag}-${name}.png` }); };
  await page.goto(base); await page.getByRole("heading", { name: /Plan the meetup/ }).waitFor(); await snap("01-landing");
  await page.goto(base + "#/sample"); await page.getByText("Places that work for everyone").waitFor(); await snap("02-sample-group");
  await page.goto(base + "#/g/SAMPLE-group-000000001"); await page.getByRole("heading", { name: "Add your times and anything to plan around" }).waitFor(); await snap("03-member-first-screen");
  await page.locator("section.card", { has: page.getByRole("heading", { name: "Places that work for everyone" }) }).screenshot({ path: `${out}${tag}-12-group-places.png` });
  const next = () => page.getByRole("button", { name: /^(Next|Skip)$/ }).click();
  await page.getByRole("button", { name: "Add mine (about a minute)" }).click(); await next();
  await page.getByRole("button", { name: "$15 or less" }).click(); await page.evaluate(() => scrollTo(0, 0)); await snap("04-member-form"); await next();
  await page.getByRole("button", { name: "Shellfish" }).click(); await page.evaluate(() => scrollTo(0, 0)); await snap("04b-member-food"); await next();
  await page.getByRole("button", { name: "Save my answers" }).click(); await page.getByText("Your answers are saved").waitFor(); await page.evaluate(() => scrollTo(0, 0)); await snap("05-member-saved");
  await page.goto(base + "#/sample"); await page.getByRole("button", { name: "A private view" }).click(); await page.getByRole("button", { name: "Alex as organiser" }).click(); await page.getByText("You're the organiser").waitFor(); await snap("06-organiser");
  await page.getByRole("button", { name: "What the group sees" }).click();
  await page.getByRole("button", { name: "Skip ahead to the hour" }).click(); await page.getByText("The list changed on the hour.").waitFor(); await snap("07-after-update");
  await page.goto(base + "#/new"); await page.getByLabel("What's it for?").fill("Dinner after the midterm"); await page.getByLabel("Your first name").fill("Sam"); await snap("13-start");
  await page.goto(base + "#/about"); await page.getByText("How Defuse keeps answers private").waitFor(); await snap("08-about");
  await page.goto(base + "#/sim");
  await page.getByRole("button", { name: "Play the sample conversation" }).click();
  await page.getByRole("button", { name: "Replay" }).waitFor({ timeout: 90000 });
  await page.getByRole("button", { name: "Group chat" }).click(); await thread("09-sim-group");
  await page.getByRole("button", { name: "Blake ↔ Defuse" }).click(); await thread("10-sim-private");
  // The final plan with its calendar button, in a fresh plan made by the simulator: open its link.
  await page.getByRole("button", { name: "Group chat" }).click();
  await page.locator(".phone.active .linkcard").first().click(); await page.getByText("The plan", { exact: true }).waitFor(); await page.evaluate(() => scrollTo(0, 0)); await snap("11-final-plan");
  await ctx.close();
}
await browser.close();
console.log("saved to", out);
