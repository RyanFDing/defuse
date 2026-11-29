// Walks every flow of the built site in headless Chromium at 390x844 under /defuse, in sample mode.
// Usage: node scripts/serve-site.mjs & node scripts/e2e.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const base = process.argv[2] ?? "http://localhost:4173/defuse/";
const shots = process.argv[3];
const errors = [];
const browser = await chromium.launch();
const ok = (cond, msg) => { if (!cond) throw new Error("FAILED: " + msg); console.log("ok -", msg); };

async function newPage(viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  return { ctx, page };
}
/** Walks the private answers, one question per screen: picks[i] = chip names (or a RegExp for hour chips) on step i, then saves. */
async function fillAnswers(page, picks = {}) {
  await page.getByRole("button", { name: "Add mine (about a minute)" }).click();
  for (let i = 0; i < 4; i++) {
    for (const name of picks[i] ?? []) {
      if (name instanceof RegExp) for (const chip of await page.getByRole("button", { name }).all()) await chip.click();
      else await page.getByRole("button", { name, exact: true }).click();
    }
    if (i < 3) await page.getByRole("button", { name: /^(Next|Skip)$/ }).click();
  }
  await page.getByRole("button", { name: "Save my answers" }).click();
}
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); };
const noHScroll = async (page, where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `no horizontal scroll: ${where}`);

// 1. Landing
{
  const { ctx, page } = await newPage();
  await page.goto(base);
  await page.getByRole("heading", { name: /Plan the meetup/ }).waitFor();
  ok(await page.getByText("Sample mode.").isVisible(), "sample-mode banner shows");
  await noHScroll(page, "landing");
  await shot(page, "landing");
  // 2. Sample run
  await page.getByRole("link", { name: "See how it works" }).click();
  await page.getByText("Sample run with a fictional group").waitFor();
  await page.getByText("Places that work for everyone").waitFor();
  const before = await page.locator(".oname").allTextContents();
  ok(before.length >= 2, `sample shows places: ${before.join(", ")}`);
  ok(!(await page.getByText("Answer privately").count()), "group view has no answer form");
  await shot(page, "sample-group");
  await page.getByRole("button", { name: "A private view" }).click();
  for (const tab of ["Alex, privately", "Blake, privately", "Casey, privately", "Alex as organiser"]) {
    await page.getByRole("button", { name: tab }).click();
    await page.getByText(/Your answers are saved|You're the organiser/).first().waitFor();
    await noHScroll(page, tab);
  }
  await page.getByRole("button", { name: "Blake, privately" }).click();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: /^(Next|Skip)$/ }).click();
  ok(await page.getByRole("button", { name: "$10 or less" }).getAttribute("aria-pressed") === "true", "Blake's private view shows Blake's own answer");
  await shot(page, "sample-private");
  await page.getByRole("button", { name: "What the group sees" }).click();
  await page.getByRole("button", { name: "Skip ahead to the hour" }).click();
  await page.getByText("The list changed on the hour.").waitFor();
  const after = await page.locator(".oname").allTextContents();
  ok(JSON.stringify(after) !== JSON.stringify(before), `places changed after Drew: ${after.join(", ")}`);
  ok(await page.getByText("The places changed", { exact: false }).first().isVisible(), "change notice shows, naming nobody");
  ok(!/updated the places/.test(await page.locator("main").innerText()), "the notice doesn't say who updated");
  const body = await page.locator("main").innerText();
  ok(!/pizza for|dairy|\$10|\$15|\$20|\$25|peanut|vegetarian|sushi|Drew (can|is|has)/i.test(body.replace(/Drew, the fourth.*|What .* told Defuse.*|"No pizza.*"|Actually, I won't walk.*|\$ is under \$12 a person, \$\$ under \$20\./g, "")), "group page shows no private value");
  await shot(page, "sample-after-drew");
  await ctx.close();
}

// 3. A visitor opens the sample plan link as a new member
{
  const { ctx, page } = await newPage();
  await page.goto(base + "#/sample"); // seeds the sample in this browser
  await page.getByText("Places that work for everyone").waitFor();
  await page.goto(base + "#/g/SAMPLE-group-000000001");
  await page.getByRole("heading", { name: "Add your times and anything to plan around" }).waitFor();
  ok(await page.getByText("including Alex").isVisible(), "member sees the answers stay private from the group, including Alex");
  ok(await page.getByText("These places are already up.").isVisible(), "a late member is told before any field that the places are already shown");
  await shot(page, "member-intro");
  await fillAnswers(page, { 1: ["$15 or less"], 2: ["Shellfish"] });
  ok(true, "member answers one question at a time");
  await page.getByText("may still show places that don't fit your answers").waitFor();
  ok(true, "late answer gets the may-still-show confirmation");
  await page.getByRole("button", { name: "Vote" }).first().click();
  await page.getByRole("button", { name: "Your vote" }).waitFor();
  ok(true, "member can vote");
  await page.getByRole("button", { name: "Delete my answers" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("heading", { name: "Add your times and anything to plan around" }).waitFor();
  ok(true, "member can delete their answers");
  await ctx.close();
}

// 3b. "Use my answers from last time": only after ticking Remember, and only on this phone (PRO-BAR step 8)
{
  const { ctx, page } = await newPage();
  await page.goto(base + "#/new");
  await page.getByLabel("What's it for?").fill("Lunch");
  await page.getByLabel("Your first name").fill("Kit");
  await page.getByRole("button", { name: "Make the link" }).click();
  await page.getByRole("heading", { name: "You're the organiser" }).waitFor();
  await page.getByRole("button", { name: "Add mine (about a minute)" }).click();
  ok(!(await page.getByRole("button", { name: "Use my budget, food and distance from last time" }).count()), "nothing to reuse before anything was remembered");
  for (let i = 0; i < 3; i++) { if (i === 1) await page.getByRole("button", { name: "$15 or less", exact: true }).click(); await page.getByRole("button", { name: /^(Next|Skip)$/ }).click(); }
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save my answers" }).click();
  await page.getByText("Your answers are saved").waitFor();
  await page.goto(base + "#/new");
  await page.getByLabel("What's it for?").fill("Dinner");
  await page.getByLabel("Your first name").fill("Kit");
  await page.getByRole("button", { name: "Make the link" }).click();
  await page.getByRole("heading", { name: "You're the organiser" }).waitFor();
  await page.getByRole("button", { name: "Add mine (about a minute)" }).click();
  await page.getByRole("button", { name: "Use my budget, food and distance from last time" }).click();
  ok(await page.getByText("Check them, then add your times.").isVisible(), "reusing last time still asks for times first (QA-PASS-4 M2)");
  await page.getByRole("button", { name: /^(Next|Skip)$/ }).click();
  ok(await page.getByRole("button", { name: "$15 or less" }).getAttribute("aria-pressed") === "true", "last time's answers prefill the next plan");
  await ctx.close();
}

// 4. Organiser flow: create → answer → show (few) → vote → lock → calendar → delete
{
  const { ctx, page } = await newPage();
  await page.goto(base + "#/new");
  await page.getByLabel("What's it for?").fill("Cheap eats");
  await page.getByLabel("Your first name").fill("Sam");
  await page.getByRole("button", { name: "Make the link" }).click();
  await page.getByText("name can't include them").waitFor();
  ok(true, "plan name with a limit word is refused");
  await page.getByLabel("What's it for?").fill("Stats 20 review");
  await page.getByRole("button", { name: "Fewer" }).click();
  await page.getByRole("button", { name: "Fewer" }).click();
  ok(await page.getByText("With two people").isVisible(), "two-person note on create");
  await page.getByRole("button", { name: "Make the link" }).click();
  await page.getByRole("heading", { name: "You're the organiser" }).waitFor();
  ok(/#\/g\/[A-Za-z0-9_-]{22}$/.test(page.url()), "address bar holds only the group link");
  ok(await page.getByText("may hint at the other person's answers").isVisible(), "organiser of two gets the two-person warning");
  ok(await page.getByText("Places show up here when Sam is ready.").isVisible(), "group sees no count while collecting");
  await shot(page, "organiser-start");
  await fillAnswers(page);
  await page.getByText("Saved. The group can't see your answers.").waitFor();
  await page.getByText("1 of 2 answered").waitFor();
  ok(true, "organiser sees the answered count");
  await page.reload();
  await page.getByText("Any time and place works for you").waitFor();
  ok(true, "a saved skip-everything answer still shows as saved after a reload");
  await page.getByRole("button", { name: "Show places to the group" }).click();
  await page.getByText("Waiting for one more answer before places can be shown").waitFor();
  ok(true, "one answer is not enough to show places");
  // A second person answers on this same browser (sample mode keeps everything in one browser): step out of the organiser's keys, answer, step back.
  const g = page.url().split("#/g/")[1];
  const keys = await page.evaluate((g) => localStorage.getItem("defuse.plan." + g), g);
  await page.evaluate((g) => localStorage.removeItem("defuse.plan." + g), g);
  await page.reload();
  await fillAnswers(page, { 1: ["$25 or less"] });
  await page.getByText("Saved. The group can't see your answers.").waitFor();
  await page.evaluate(([g, k]) => localStorage.setItem("defuse.plan." + g, k), [g, keys]);
  await page.reload();
  await page.getByText("2 of 2 answered").waitFor();
  await page.getByRole("button", { name: "Show places to the group" }).click();
  await page.getByText("Everyone has answered. In a group of 2").waitFor();
  ok(true, "few-answers warning before showing");
  await page.getByRole("button", { name: "Show the places" }).click();
  await page.getByText("Places that work for everyone").waitFor();
  await page.getByRole("button", { name: "Vote" }).first().click();
  await page.getByText("1 vote", { exact: true }).waitFor();
  await page.getByRole("button", { name: /^Lock .+ as the plan$/ }).first().click();
  ok(await page.getByText(/1 of 2 has voted so far/).isVisible(), "locking early asks first, with waiting as the default");
  await page.getByRole("button", { name: "Lock it" }).click();
  await page.getByText("The plan", { exact: true }).waitFor();
  ok(await page.getByRole("button", { name: /^Add mine/ }).count() === 0, "after the lock nobody is asked to answer");
  await shot(page, "final");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Add to calendar" }).click()]);
  const ics = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString());
  ok(ics.includes("BEGIN:VEVENT") && ics.includes("TZID=America/Los_Angeles"), "calendar file downloads");
  await page.locator("summary", { hasText: /^More$/ }).click();
  await page.getByRole("button", { name: "Delete this plan" }).click();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("heading", { name: /Plan the meetup/ }).waitFor();
  ok(true, "organiser can delete the plan");
  await ctx.close();
}

// 4c. No shared time: places still show, the page says to pick a time, and the locked plan has no calendar file
{
  const { ctx, page } = await newPage();
  await page.goto(base + "#/new");
  await page.getByLabel("What's it for?").fill("Problem set");
  await page.getByLabel("Your first name").fill("Rae");
  await page.getByRole("button", { name: "Fewer" }).click();
  await page.getByRole("button", { name: "Fewer" }).click();
  await page.getByRole("button", { name: "Make the link" }).click();
  await page.getByRole("heading", { name: "You're the organiser" }).waitFor();
  const answerAt = async (hourLabel) => {
    await fillAnswers(page, { 0: [new RegExp(`, ${hourLabel} to `)] });
    await page.getByText("Your answers are saved").waitFor();
  };
  await answerAt("10:00 AM");
  const g = page.url().split("#/g/")[1];
  const keys = await page.evaluate((g) => localStorage.getItem("defuse.plan." + g), g);
  await page.evaluate((g) => localStorage.removeItem("defuse.plan." + g), g);
  await page.reload();
  await answerAt("8:00 PM");
  await page.evaluate(([g, k]) => localStorage.setItem("defuse.plan." + g, k), [g, keys]);
  await page.reload();
  await page.getByRole("button", { name: "Show places to the group" }).click();
  await page.getByRole("button", { name: /^Show (anyway|the places)$/ }).click();
  await page.getByText("Pick a time in the chat.").first().waitFor();
  ok(true, "no shared time: places shown with 'Pick a time in the chat.'");
  ok(await page.getByText("No hour block works for everyone on these days.").isVisible(), "the organiser is told no hours overlap (QA-PASS-2 m11)");
  await page.getByRole("button", { name: /^Lock .+ as the plan$/ }).first().click();
  ok(await page.getByText(/0 of 2 have voted so far/).isVisible(), "locking early asks first, with waiting as the default");
  await page.getByRole("button", { name: "Lock it" }).click();
  await page.getByText("The plan", { exact: true }).waitFor();
  ok((await page.getByRole("button", { name: "Add to calendar" }).count()) === 0, "no calendar file without a time");
  await ctx.close();
}

// 4b. Group-chat simulator: the scripted conversation runs the real agent
{
  const { ctx, page } = await newPage();
  await page.goto(base + "#/sim");
  await page.getByText("Simulator. This runs the real Defuse agent").waitFor();
  await page.getByRole("button", { name: "Play the sample conversation" }).click();
  await page.getByRole("button", { name: "Replay" }).waitFor({ timeout: 90000 });
  await page.waitForFunction(() => !document.querySelector(".sim button.primary")?.textContent?.includes("Playing"), null, { timeout: 60000 });
  await page.getByRole("button", { name: "Group chat" }).click();
  const group = (await page.locator(".phone.active .bubble").allTextContents()).join("\n");
  ok(/Hi, I'm Defuse, a bot\./.test(group), "sim: group intro");
  ok(/1\) /.test(group), "sim: places posted in the group");
  ok(/Options updated\./.test(group), "sim: late private changes reach the group as 'Options updated.'");
  ok(/Most votes: /.test(group), "sim: plan posted after the votes");
  ok(!/peanut|\bnuts?\b|vegetarian|dairy|\$10|\$15|\$20|walk more/i.test(group.replace(/These fit the answers I have; \$ is under \$12 each, \$\$ under \$20 \(estimates\)\. Check menus for allergies\./g, "")), "sim: nothing private in the group thread");
  await noHScroll(page, "sim");
  await shot(page, "sim-group");
  await page.getByRole("button", { name: "Blake ↔ Defuse" }).click();
  const blake = (await page.locator(".phone.active .bubble").allTextContents()).join("\n");
  ok(/Hi Blake, it's Defuse, the bot/.test(blake) && /peanut/.test(blake), "sim: Blake's private thread shows only Blake's answers");
  await shot(page, "sim-private");
  await page.getByRole("button", { name: "Group chat" }).click();
  const link = page.locator(".phone.active .linkcard").first();
  await link.click();
  await page.getByText("The plan", { exact: true }).waitFor();
  ok(true, "sim: the plan link opens the real plan page");
  await ctx.close();
}

// 5. Desktop width and a broken link
{
  const { ctx, page } = await newPage({ width: 1280, height: 800 });
  await page.goto(base + "#/g/not-a-key");
  await page.getByText("That link doesn't look complete").waitFor();
  ok(true, "broken link message");
  // Keyboard: the skip link moves focus to the content without changing the route (A11Y-REVIEW B1); each route has its own title.
  await page.goto(base + "#/about");
  await page.reload();
  await page.getByText("How Defuse keeps answers private").waitFor();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  ok(await page.evaluate(() => document.activeElement?.id === "main" && location.hash === "#/about"), "skip link focuses the content and keeps the route");
  ok((await page.title()).startsWith("Privacy"), "route-specific page title");
  // A made-up private link is refused and nothing is kept (SECURITY-REVIEW B1).
  await page.goto(base + "#/sample");
  await page.getByText("Places that work for everyone").waitFor();
  await page.goto(base + "#/me/SAMPLE-group-000000001.AttackerChosenKey00000");
  await page.getByText("This private link doesn't open anything").waitFor();
  ok(!page.url().includes("Attacker"), "private key taken out of the address bar");
  ok(!(await page.evaluate(() => JSON.stringify(localStorage)).then((x) => x.includes("AttackerChosenKey"))), "a made-up private key is never stored");
  await page.goto(base + "#/me/SAMPLE-group-000000001.SAMPLE-member-blake-01");
  await page.getByText("This link opens saved answers").waitFor();
  ok(true, "a real private link asks before opening saved answers");
  await page.goto(base + "#/g/AAAAAAAAAAAAAAAAAAAAAA");
  await page.getByText("We can't find this plan from here").waitFor();
  ok(true, "unknown plan message");
  await ctx.close();
}

await browser.close();
if (errors.length) { console.error("Console errors:\n" + errors.join("\n")); process.exit(1); }
console.log("PASS: no console errors");
