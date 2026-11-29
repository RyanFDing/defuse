// Shoots the frames for the self-playing 90-second walkthrough (launch/walkthrough/index.html) from the built site in sample mode.
// Usage: npm run build:site && node scripts/serve-site.mjs & node launch/walkthrough/shoot.mjs [baseUrl]
// Every frame is the sample page or the simulator: fictional people, in the browser.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.argv[2] ?? "http://localhost:4173/defuse/";
const out = new URL("./img/", import.meta.url).pathname;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" });
await ctx.addInitScript(() => addEventListener("DOMContentLoaded", () => {
  const st = document.createElement("style"); st.textContent = ".banner:not(.strong) { display: none !important; }"; document.head.append(st); // same as scripts/screens.mjs
}));
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
const snap = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: `${out}${name}.jpg`, type: "jpeg", quality: 82 }); };
const top = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (el) scrollTo(0, el.getBoundingClientRect().top + scrollY - 12); }, sel);

await page.goto(base + "#/sample");
await page.getByText("Places that work for everyone").waitFor();
await page.evaluate(() => scrollTo(0, 0)); await snap("01-sample");
await page.getByRole("button", { name: "A private view" }).click();
await page.getByRole("button", { name: /Blake/ }).first().click();
await page.getByText("Nobody else in the group sees this").waitFor(); await page.evaluate(() => scrollTo(0, 0)); await snap("02-blake");
await page.getByRole("button", { name: "What the group sees" }).click();
await page.getByRole("heading", { name: "Places that work for everyone" }).waitFor();
await page.getByRole("heading", { name: "Places that work for everyone" }).evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 12)); await snap("03-group");
await page.getByRole("button", { name: "Skip ahead to the hour" }).evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 200)); await snap("04-before");
await page.getByRole("button", { name: "Skip ahead to the hour" }).click();
await page.getByText("The list changed on the hour.").waitFor();
await page.getByRole("heading", { name: "Places that work for everyone" }).evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 140)); await snap("05-after");
await page.getByText("The list changed on the hour.").evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 24)); await snap("05b-note");
await page.getByRole("button", { name: "A private view" }).click();
await page.getByRole("button", { name: "Alex as organiser" }).click(); await page.getByText("You're the organiser").waitFor();
await page.evaluate(() => scrollTo(0, 0)); await snap("06-organiser");

await page.goto(base + "#/sim");
await page.getByRole("button", { name: "Play the sample conversation" }).click();
await page.getByRole("button", { name: "Replay" }).waitFor({ timeout: 120000 });
await page.evaluate(() => scrollTo(0, 0)); await snap("07-sim-top");
await page.getByRole("button", { name: "Group chat" }).click();
await page.locator(".phone.active").getByText(/Options updated/).first().evaluate((el) => el.scrollIntoView({ block: "center" }));
await page.waitForTimeout(400);
{ // crop to end just after the "Options updated." bubble (PSYCH-WALKTHROUGH M2: the next bubble showed a pizza place right after Drew's private "no dairy")
  const box = await page.locator(".phone.active").boundingBox();
  const upd = await page.locator(".phone.active").getByText(/Options updated/).first().boundingBox();
  await page.screenshot({ path: `${out}08-sim-group.jpg`, type: "jpeg", quality: 82, clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, upd.y + upd.height + 24 - box.y) } });
}
await page.getByRole("button", { name: "Drew ↔ Defuse" }).click().catch(() => page.getByRole("button", { name: /↔ Defuse/ }).last().click());
await page.waitForTimeout(400); await page.locator(".phone.active").screenshot({ path: `${out}09-sim-private.jpg`, type: "jpeg", quality: 82 });
await browser.close();
if (errors.length) { console.error("console errors:\n" + errors.join("\n")); process.exit(1); }
console.log("saved to", out);
