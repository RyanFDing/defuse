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
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: tag === "phone" ? 2 : 1, colorScheme: "light" });
  const page = await ctx.newPage();
  const snap = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: `${out}${tag}-${name}.png` }); };
  await page.goto(base); await page.getByRole("heading", { name: /Plan the meetup/ }).waitFor(); await snap("01-landing");
  await page.goto(base + "#/sample"); await page.getByText("Places that work for everyone").waitFor(); await snap("02-sample-group");
  await page.goto(base + "#/g/SAMPLE-group-000000001"); await page.getByRole("heading", { name: "Answer privately" }).waitFor(); await snap("03-member-first-screen");
  await page.locator("section.card", { has: page.getByRole("heading", { name: "Places that work for everyone" }) }).screenshot({ path: `${out}${tag}-12-group-places.png` });
  await page.getByRole("button", { name: "Start (about a minute)" }).click();
  await page.getByRole("button", { name: "Up to $15" }).click(); await page.getByRole("button", { name: "Shellfish" }).click(); await snap("04-member-form");
  await page.getByRole("button", { name: "Save my answers" }).click(); await page.getByText("Your answers are saved").waitFor(); await page.evaluate(() => scrollTo(0, 0)); await snap("05-member-saved");
  await page.goto(base + "#/sample"); await page.getByRole("button", { name: "Alex as organiser" }).click(); await page.getByText("You're the organiser").waitFor(); await snap("06-organiser");
  await page.getByRole("button", { name: "What the group sees" }).click();
  await page.getByRole("button", { name: "They answer, then Alex taps Update places" }).click(); await page.getByText("Alex tapped Update places").waitFor(); await snap("07-after-update");
  await page.goto(base + "#/about"); await page.getByText("How Defuse keeps answers private").waitFor(); await snap("08-about");
  await page.goto(base + "#/sim");
  await page.getByRole("button", { name: "Play the sample conversation" }).click();
  await page.waitForFunction(() => !document.querySelector(".sim button.primary")?.textContent?.includes("Playing"), null, { timeout: 90000 });
  await page.getByRole("button", { name: "Group chat" }).click(); await page.locator(".phones").scrollIntoViewIfNeeded(); await snap("09-sim-group");
  await page.getByRole("button", { name: "Blake ↔ Defuse" }).click(); await page.locator(".phones").scrollIntoViewIfNeeded(); await snap("10-sim-private");
  // The final plan with its calendar button, in a fresh plan made by the simulator: open its link.
  await page.getByRole("button", { name: "Group chat" }).click();
  await page.locator(".phone.active .linkcard").first().click(); await page.getByText("The plan", { exact: true }).waitFor(); await page.evaluate(() => scrollTo(0, 0)); await snap("11-final-plan");
  await ctx.close();
}
await browser.close();
console.log("saved to", out);
