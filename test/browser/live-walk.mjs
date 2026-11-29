// Walks the real (live-mode) site in headless Chromium at 390x844 against a mocked Convex backend.
//
// What it does, all by itself:
//   1. builds web/ with PUBLIC_CONVEX_URL=https://mock-defuse.convex.cloud and BASE_PATH=/defuse into a temp dir
//      (site/ is left alone), so the page uses ConvexClient from convex/browser, not the in-browser sample backend;
//   2. serves that build under /defuse/ on a free local port;
//   3. answers the page's Convex sync WebSocket with test/browser/convex-mock.mjs, which runs src/core/service.ts on an
//      in-memory store in this process (nothing connects to a real Convex server; any HTTP request to Convex fails the run);
//   4. walks: organiser creates a plan for 4 -> copies the group link and the organiser link (and checks the organiser
//      link opens on another phone) -> three people, each in a fresh browser context, answer with different limits ->
//      organiser shows the places (through the few-answers confirm) -> the members' open pages update live -> a
//      stranger's view of the group page shows no private value -> members vote -> two members change their answers
//      (one to "Free") and a fourth person answers late -> organiser taps "Update places" and sees it set for the hour ->
//      the mock's clock is moved past that hour, its scheduler runs plans:publishScheduled -> open pages get the new list
//      live, votes are reset, no private value shows, a returning visitor sees the change notice -> members vote again ->
//      organiser locks -> every open page, and a fresh load of the group link, shows the final card;
//      (the browsers keep their real clock, so during the last part the backend runs up to ~70 minutes ahead of them)
//   5. fails (exit 1) on any console error, page error, mock problem, unexpected HTTP call or horizontal scroll.
//      A known product bug is pinned with pinnedBug(): printed as "KNOWN PRODUCT BUG", failing only once it's fixed.
// sample mode is walked by scripts/e2e.mjs; this covers only live mode.
//
// Run: node test/browser/live-walk.mjs            (add --keep to keep the temp build, -v to log every mutation)
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { serveSite } from "./serve.mjs";
import { startMockConvex } from "./convex-mock.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const repo = resolve(import.meta.dirname, "..", "..");
const CONVEX_URL = "https://mock-defuse.convex.cloud";
const verbose = process.argv.includes("-v");
const keep = process.argv.includes("--keep");

const errors = [];
// Console errors the walk causes on purpose; each is allowed once. ConvexClient logs every failed mutation to the console.
const expected = [];
const ok = (cond, msg) => { if (!cond) throw new Error("FAILED: " + msg); console.log("ok -", msg); };

// 1. Build the live site into a temp dir.
const tmp = mkdtempSync(join(tmpdir(), "defuse-live-walk-"));
const out = join(tmp, "site-live");
process.on("exit", () => { if (!keep) rmSync(tmp, { recursive: true, force: true }); }); // also on an early crash
{
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [join(repo, "node_modules", "vite", "bin", "vite.js"), "build", "web", "--outDir", out, "--emptyOutDir", "--logLevel", "warn"], {
    cwd: repo, env: { ...process.env, BASE_PATH: "/defuse", PUBLIC_CONVEX_URL: CONVEX_URL }, encoding: "utf8",
  });
  if (r.status !== 0) { console.error(r.stdout, r.stderr); rmSync(tmp, { recursive: true, force: true }); process.exit(1); }
  console.log(`built live-mode site in ${Date.now() - t0} ms`);
}

// 2-3. Serve it and start the mock backend.
const site = await serveSite(out);
const mock = await startMockConvex({ log: verbose ? (m) => console.log("  [mock]", m) : undefined });
const base = site.url;
const browser = await chromium.launch();
const contexts = [];

async function newPage(name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(base).origin });
  await mock.attach(ctx);
  contexts.push(ctx);
  return watch(await ctx.newPage(), name);
}
/** Collects console errors and page errors from a page. */
function watch(page, name) {
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const i = expected.findIndex((re) => re.test(m.text()));
    if (i >= 0) expected.splice(i, 1);
    else errors.push(`[${name}] console: ${m.text()}`);
  });
  page.on("pageerror", (e) => errors.push(`[${name}] pageerror: ${e}`));
  return page;
}
// A product bug the walk pins (like vitest's it.fails): it prints, and the run fails only if the bug stops reproducing,
// so whoever fixes it is told to turn the check into a plain assertion.
const knownBugs = [];
const pinnedBug = (stillBroken, msg) => {
  if (!stillBroken) throw new Error("FAILED: known bug no longer reproduces, make this a plain assertion: " + msg);
  knownBugs.push(msg);
  console.log("KNOWN PRODUCT BUG -", msg);
};
/** Walks the private answers, one question per screen (same as scripts/e2e.mjs): picks[i] = chip names or a RegExp for hour chips. */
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
/** Opens a saved answer with Edit and walks it again: picks[i] = chips to tap on step i (taps toggle what's already set). */
async function editAnswers(page, picks = {}) {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  for (let i = 0; i < 4; i++) {
    for (const name of picks[i] ?? []) await page.getByRole("button", { name, exact: true }).click();
    if (i < 3) await page.getByRole("button", { name: /^(Next|Skip)$/ }).click();
  }
  await page.getByRole("button", { name: "Save my answers" }).click();
}
const noHScroll = async (page, where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `no horizontal scroll: ${where}`);
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());


const privateRe = /\$10|10 or less|vegetarian|peanut|dairy|budget|skipp?ed/i;
// ---- extra checks ----
const GROUPVIEW_KEYS = ["title", "organiser_name", "size", "days", "from_hour", "to_hour", "status", "round", "options", "window", "window_label", "empty", "change_notice", "final", "expiresAt"].sort(); // GroupView in src/core/service.ts
const OPTION_KEYS = ["id", "name", "address", "kind", "price_label", "walk_label", "hours_label", "map_url"].sort(); // PublicOption in src/core/venues.ts
const venuesData = JSON.parse(readFileSync(join(repo, "data", "venues.json"), "utf8"));
const sameKeys = (o, want) => JSON.stringify(Object.keys(o).sort()) === JSON.stringify(want);
/** Checks every groupView/preview result the mock has sent so far: exact keys, no money figures, no private words. */
function checkRecordedViews(when) {
  const views = mock.stats.views;
  ok(views.length > 0, `${when}: the mock recorded group-view results (${views.length})`);
  const bad = [];
  for (const { name, json } of views) {
    const v = JSON.parse(json);
    const opts = [...v.options, ...(v.final?.option ? [v.final.option] : [])];
    if (!sameKeys(v, GROUPVIEW_KEYS)) bad.push(`${name} top-level keys: ${Object.keys(v).sort()}`);
    for (const o of opts) if (!sameKeys(o, OPTION_KEYS)) bad.push(`${name} option keys: ${Object.keys(o).sort()}`);
    if (v.final && !sameKeys(v.final, ["option", "window", "window_label", "by_majority"].sort())) bad.push(`${name} final keys: ${Object.keys(v.final).sort()}`);
    const m = json.match(/\$\s?\d/) ?? json.match(privateRe);
    if (m) bad.push(`${name} contains "${m[0]}"`);
  }
  ok(bad.length === 0, `${when}: all ${views.length} recorded group-view results have exact keys and no money figure or private word${bad.length ? ` (${bad[0]})` : ""}`);
}
/** Waits until the mock has pushed no Transition for `quietMs`, so a wrong live push would already have landed. */
async function mockQuiet(quietMs = 500) {
  let last = -1, since = Date.now();
  for (;;) {
    if (mock.stats.transitions !== last) { last = mock.stats.transitions; since = Date.now(); }
    else if (Date.now() - since >= quietMs) return;
    await new Promise((r) => setTimeout(r, 50));
  }
}

let failure = null;
try {
  // Organiser: a refused name comes back through ConvexError data, then a real plan for 4.
  const org = await newPage("organiser");
  await org.goto(base + "#/new");
  await org.getByLabel("What's it for?").waitFor();
  ok(!(await org.getByText("Sample mode.").count()), "live build: no sample-mode banner");
  await noHScroll(org, "create");
  await org.getByLabel("What's it for?").fill("Cheap eats");
  await org.getByLabel("Your first name").fill("Sam");
  expected.push(/\[CONVEX M\(plans:createPlan\)\][\s\S]*name can't include/);
  await org.getByRole("button", { name: "Make the link" }).click();
  await org.getByText("name can't include them").waitFor();
  ok(true, "a refused plan name shows the server's ConvexError text");
  await org.getByLabel("What's it for?").fill("Stats study session");
  ok(await org.locator(".stepper output").textContent() === "4", "group size is 4");
  await org.getByRole("button", { name: "Make the link" }).click();
  await org.getByRole("heading", { name: "You're the organiser" }).waitFor();
  const groupKey = org.url().split("#/g/")[1];
  ok(/^[A-Za-z0-9_-]{22}$/.test(groupKey), "address bar holds only the group link");
  ok(mock.tables.plans.length === 1, "the plan was saved in the (mock) backend");
  ok(await org.getByText("Places show up here when Sam is ready.").isVisible(), "group view is collecting");
  await noHScroll(org, "organiser start");

  await org.getByRole("button", { name: "Copy just the link" }).click();
  const groupLink = await clipboard(org);
  ok(groupLink === `https://mock-defuse.convex.site/p/${groupKey}`, `group link is the backend's preview page: ${groupLink}`);
  const more = org.locator("details.more").filter({ has: org.locator("summary", { hasText: /^More$/ }) });
  await more.locator("summary").click();
  await more.getByRole("button", { name: "Copy my private link" }).click();
  const organiserLink = await clipboard(org);
  ok(new RegExp(`#/o/${groupKey}\\.[A-Za-z0-9_-]{22}\\.[A-Za-z0-9_-]{22}$`).test(organiserLink) && organiserLink.startsWith(base), "organiser link holds the group and organiser keys");
  await more.locator("summary").click();

  // The organiser link opens the organiser controls on another phone.
  {
    const other = await newPage("organiser-2nd-phone");
    await other.goto(organiserLink);
    await other.getByRole("heading", { name: "This link opens a plan's organiser controls" }).waitFor();
    ok(!other.url().includes("#/o/"), "organiser key taken out of the address bar");
    await other.getByRole("button", { name: "It's my plan, continue" }).click();
    await other.getByRole("heading", { name: "You're the organiser" }).waitFor();
    await other.getByText("0 of 4 answered").waitFor();
    ok(true, "organiser link opens the organiser controls in a fresh browser");
    await other.context().close();
  }

  // Three people answer, each on their own phone. The group page has no preview route here (the /p/ link is served by
  // convex/http.ts on .convex.site), so they open the site's own group route for the same key.
  const members = [
    { name: "budget", picks: { 0: [/, (6|7):00 PM to /], 1: ["$10 or less"] } },
    { name: "avoids", picks: { 2: ["Vegetarian", "Peanuts"] } },
    { name: "skips", picks: {} },
  ];
  for (const m of members) {
    m.page = await newPage(m.name);
    await m.page.goto(base + "#/g/" + groupKey);
    await m.page.getByRole("heading", { name: "Add your times and anything to plan around" }).waitFor();
    await noHScroll(m.page, `${m.name}: intro`);
    await fillAnswers(m.page, m.picks);
    await m.page.getByText("Saved. The group can't see your answers.").waitFor();
    await noHScroll(m.page, `${m.name}: saved`);
    ok(true, `member "${m.name}" saved answers`);
  }
  ok(mock.tables.entries.length === 3, "three entries reached the backend");
  // Positive control for the privacy check below: the private values really were sent to the server.
  const sent = mock.tables.entries.map((e) => e.entry);
  ok(sent.some((e) => e.budget === 10) && sent.some((e) => e.diet?.includes("vegetarian") && e.avoid?.includes("peanut")) && sent.some((e) => e.slots === null && e.budget === null),
    "the backend holds the $10 budget, the vegetarian + peanut limits and a skip-everything answer");

  // Organiser shows the places: 3 of 4 asks first.
  await org.getByRole("button", { name: "Refresh" }).click();
  await org.getByText("3 of 4 answered").waitFor();
  ok(true, "organiser sees 3 of 4 answered");
  await org.getByRole("button", { name: "Show places to the group" }).click();
  const confirm = org.getByRole("alertdialog", { name: "Few answers" });
  await confirm.waitFor();
  ok(/Only 3 answered/.test(await confirm.innerText()), "few-answers confirm appears");
  await confirm.getByRole("button", { name: /^Show (anyway|the places)$/ }).click();
  await org.getByRole("heading", { name: "Places that work for everyone" }).waitFor();
  await noHScroll(org, "organiser voting");
  let places = await org.locator(".oname").allTextContents();
  ok(places.length >= 2, `places shown: ${places.join(", ")}`);

  // Members' open pages update over the subscription, without a reload.
  for (const m of members) await m.page.getByRole("heading", { name: "Places that work for everyone" }).waitFor();
  ok(true, "members' open pages show the places live (onUpdate)");

  // What the group sees: a stranger's fresh view of the group page shows no private value.
  const stranger = await newPage("stranger");
  await stranger.goto(base + "#/g/" + groupKey);
  await stranger.getByRole("heading", { name: "Places that work for everyone" }).waitFor();
  await noHScroll(stranger, "group page");
  const body = await stranger.locator("main").innerText();
  if (verbose) console.log(body);
  const strangerHtml = await stranger.evaluate(() => document.documentElement.outerHTML);
  const hitHtml = strangerHtml.replace(/\$ is under \$12 a person, \$\$ under \$20\./g, "").match(/\$\s?\d|\$10|10 or less|vegetarian|peanut|dairy|budget|skipp?ed/i);
  ok(!hitHtml, `stranger's whole group-page HTML shows no money figure or private value${hitHtml ? ` (found "${hitHtml[0]}")` : ""}`);
  const hit = body.replace(/\$ is under \$12 a person, \$\$ under \$20\./g, "").match(privateRe);
  ok(!hit, `group page shows no private value${hit ? ` (found "${hit[0]}")` : ""}`);

  // Votes: two for the first place, one for the second.
  for (const [i, m] of members.entries()) {
    await m.page.getByRole("button", { name: `Vote for ${places[i === 2 ? 1 : 0]}` }).click();
    await m.page.getByRole("button", { name: `Your vote: ${places[i === 2 ? 1 : 0]}` }).waitFor();
    await noHScroll(m.page, `${m.name}: voted`);
  }
  ok(mock.tables.votes.length === 3, "members voted");

  // Late answers and the update on the hour. Two people who were in the shown places change their answers (one to a
  // stricter money limit), and a fourth person answers for the first time.
  await editAnswers(members[0].page, { 1: ["Free"] });
  await editAnswers(members[1].page, { 2: ["Dairy"] });
  const fourth = { name: "fourth", picks: { 3: ["10 min"] } };
  fourth.page = await newPage(fourth.name);
  await fourth.page.goto(base + "#/g/" + groupKey);
  await fourth.page.getByText("These places are already up.").waitFor();
  ok(true, "a late member is told the places are already up");
  await fillAnswers(fourth.page, fourth.picks);
  await fourth.page.getByText("may still show places that don't fit your answers").waitFor();
  await noHScroll(fourth.page, "fourth: saved late");
  for (const m of [...members.slice(0, 2), fourth]) ok(await m.page.getByText("may still show places that don't fit your answers").isVisible(), `${m.name}: late change is saved with the may-still-show notice`);
  ok(mock.tables.entries.find((e) => e.entry.budget === 0) && mock.tables.entries.find((e) => e.entry.avoid.includes("dairy")) && mock.tables.entries.length === 4, "the backend holds the new Free limit, the added Dairy and a fourth answer");
  await mockQuiet();
  ok(JSON.stringify(await stranger.locator(".oname").allTextContents()) === JSON.stringify(places), "late answers don't change the group's list by themselves");

  await org.getByRole("button", { name: "Refresh" }).click();
  await org.getByText("4 of 4 answered").waitFor();
  await org.getByText("There are new answers since you showed the places.").waitFor();
  ok(true, "organiser sees there are new answers");
  await org.getByRole("button", { name: "Update places" }).click();
  const note = org.getByText(/^Update set for \d{1,2}:\d\d (AM|PM)\. The list changes then\.$/);
  await note.waitFor();
  ok(mock.stats.scheduled.length === 1, "the update is scheduled once, on the backend's scheduler");
  const updateAt = mock.stats.scheduled[0].at;
  const hourLabel = await org.evaluate((ms) => { const d = new Date(ms); return d.toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" }); }, updateAt);
  ok(updateAt % 3600000 === 0 && updateAt - mock.now() >= 10 * 60000 && (await note.textContent()).includes(hourLabel), `organiser sees the update set for the hour: "${await note.textContent()}"`);
  await noHScroll(org, "organiser update scheduled");
  await org.getByRole("button", { name: "Update places" }).count().then((n) => ok(n === 0, "no second update button while one is waiting"));
  ok(JSON.stringify(await stranger.locator(".oname").allTextContents()) === JSON.stringify(places) && mock.tables.votes.length === 3, "nothing changes for the group before the hour");

  // Someone who saw the first list and closed the tab, to come back after the update.
  const returner = await newPage("returner");
  await returner.goto(base + "#/g/" + groupKey);
  await returner.getByRole("heading", { name: "Places that work for everyone" }).waitFor();
  ok(await returner.evaluate((g) => localStorage.getItem("defuse.seen." + g), groupKey) === "1", "returner's phone remembers seeing round 1");
  const returnerCtx = returner.context();
  await returner.close();

  // The backend's clock passes the hour: the scheduled publish runs and every subscriber gets the new list.
  // The browsers keep their own clock, now behind the backend's by up to about 70 minutes.
  await mock.advanceClock(updateAt - mock.now() + 1000);
  ok(mock.stats.scheduledRuns.length === 1 && mock.stats.scheduledRuns[0].published === true, "the scheduled publish ran after the hour and published");
  const before = places;
  const watchers = [...members, fourth, { name: "stranger", page: stranger }];
  for (const m of watchers) {
    await m.page.waitForFunction((old) => JSON.stringify([...document.querySelectorAll(".oname")].map((e) => e.textContent)) !== old, JSON.stringify(before));
  }
  places = await stranger.locator(".oname").allTextContents();
  ok(places.length >= 1, `open group pages updated live to the new list: ${places.join(", ")} (was ${before.join(", ")})`);
  for (const m of watchers) {
    ok(JSON.stringify(await m.page.locator(".oname").allTextContents()) === JSON.stringify(places), `${m.name}: shows the new list`);
    await noHScroll(m.page, `${m.name}: after the update`);
  }
  // The change notice. Someone coming back to the plan after the update is told the places changed:
  const back = watch(await returnerCtx.newPage(), "returner");
  await back.goto(base + "#/g/" + groupKey);
  await back.getByRole("heading", { name: "Places that work for everyone" }).waitFor();
  const notice = back.locator(".notice", { hasText: "The places changed" });
  await notice.waitFor();
  const noticeText = (await notice.innerText()).trim();
  ok(noticeText === "The places changed. Please vote on the new list.", `returning visitor: change notice shows and names nobody ("${noticeText}")`);
  ok(JSON.stringify(await back.locator(".oname").allTextContents()) === JSON.stringify(places), "returning visitor sees the new list");
  await noHScroll(back, "returner: change notice");
  // KNOWN PRODUCT BUG (docs/lanes/D4.md finding 0): a page open through the update shows no notice. Results in
  // web/src/Plan.tsx reads the seen round once at mount (useState initialiser) and only ever writes it to storage, so a
  // page first opened with no stored round keeps seenRound = null: the vote vanishes and the list changes silently.
  // Fix suggested: setSeenRound((s) => s ?? view.round) when the first list arrives. Once fixed, this pin fails: replace it
  // with a wait for the notice on all five pages (the fourth opened while the first list was up, so it saw it too).
  await stranger.waitForTimeout(1500);
  const openWithNotice = [];
  for (const m of [...members, fourth, { name: "stranger", page: stranger }]) if (await m.page.locator(".notice", { hasText: "The places changed" }).count()) openWithNotice.push(m.name);
  pinnedBug(openWithNotice.length === 0, `pages open through the update (${[...members.map((m) => m.name), "fourth", "stranger"].join(", ")}) get the new list and lose their votes, but no "The places changed" notice (web/src/Plan.tsx Results, seenRound)`);
  const after = (await stranger.locator("main").innerText()).replace(/\$ is under \$12 a person, \$\$ under \$20\./g, "");
  if (verbose) console.log(after);
  const afterHtml = (await stranger.evaluate(() => document.documentElement.outerHTML)).replace(/\$ is under \$12 a person, \$\$ under \$20\./g, "");
  const hitHtml2 = afterHtml.match(/\$\s?\d|\$10|10 or less|vegetarian|peanut|dairy|budget|skipp?ed/i);
  ok(!hitHtml2, `stranger's group-page HTML after the update shows no money figure or private value${hitHtml2 ? ` (found "${hitHtml2[0]}")` : ""}`);
  // Round 2 must honour the budgets: someone answered Free and someone added Dairy.
  {
    const cards = await stranger.locator("ol.options > li").evaluateAll((els) => els.map((e) => ({ name: e.querySelector(".oname")?.textContent ?? "", meta: e.querySelector(".meta")?.textContent ?? "", text: e.textContent ?? "" })));
    ok(cards.length >= 1 && cards.every((c) => c.meta.startsWith("Free spot on campus")), `after the update every place card is a free spot (${cards.map((c) => `${c.name}: ${c.meta.split(" · ")[0]}`).join("; ")})`);
    const dairyWords = mock.core.FAMILIES.dairy;
    const wordHit = cards.flatMap((c) => dairyWords.filter((w) => c.text.toLowerCase().includes(w)).map((w) => `${c.name}: ${w}`));
    ok(wordHit.length === 0, `no shown place card mentions a dairy word${wordHit.length ? ` (${wordHit[0]})` : ""}`);
    const shown = JSON.parse(mock.stats.views.at(-1).json).options.map((o) => o.id);
    const venues = shown.map((id) => venuesData.find((v) => v.id === id));
    ok(venues.length >= 1 && venues.every((v) => v && v.kind === "free"), `backend round-2 options are all free venues (${shown.join(", ")})`);
    const dairyVenue = venues.filter((v) => v && [...v.serves, ...v.prominent].some((w) => dairyWords.includes(String(w).toLowerCase())));
    ok(dairyVenue.length === 0, `no round-2 option serves or prominently features dairy${dairyVenue.length ? ` (${dairyVenue[0].id})` : ""}`);
  }
  checkRecordedViews("after the update");
  const hit2 = after.match(privateRe);
  ok(!hit2, `group page after the update shows no private value${hit2 ? ` (found "${hit2[0]}")` : ""}`);
  ok(!/Sam updated|updated the places|because|changed (his|her|their)/i.test(after), "the update names nobody and gives no reason");
  ok(mock.tables.votes.length === 0, "votes were reset by the update (backend)");
  for (const m of members) ok(!(await m.page.getByRole("button", { name: /^Your vote/ }).count()), `${m.name}: no vote carried over to the new list`);
  await org.getByText("0 of 4 voted").waitFor();
  ok(true, "organiser sees 0 of 4 voted on the new list");
  ok(!(await org.getByText(/^Update set for/).count()), "the waiting-update note is gone after it published");

  // Votes again on the new list: two for the first place, one for the last.
  for (const [i, m] of members.entries()) {
    const pick = places[i === 2 ? places.length - 1 : 0];
    await m.page.getByRole("button", { name: `Vote for ${pick}` }).click();
    await m.page.getByRole("button", { name: `Your vote: ${pick}` }).waitFor();
  }
  ok(mock.tables.votes.length === 3, "members voted on the new list");

  // Organiser locks the first place; 3 of 4 voted, so it asks first.
  await org.getByRole("button", { name: `Lock ${places[0]} as the plan` }).click();
  await org.getByText("3 of 4 have voted so far").waitFor();
  ok(true, "organiser sees 3 of 4 voted before locking");
  await org.getByRole("button", { name: "Lock it" }).click();
  await org.getByText("The plan", { exact: true }).waitFor();
  ok(await org.locator("#final-h").textContent() === places[0], `organiser page shows the final card: ${places[0]}`);
  await noHScroll(org, "organiser final");
  for (const m of [...members, fourth, { name: "stranger", page: stranger }]) {
    await m.page.getByText("The plan", { exact: true }).waitFor();
    ok(await m.page.locator("#final-h").textContent() === places[0], `${m.name}: open page shows the final card live`);
    await noHScroll(m.page, `${m.name}: final`);
  }
  const late = await newPage("late-visitor");
  await late.goto(base + "#/g/" + groupKey);
  await late.getByText("The plan", { exact: true }).waitFor();
  ok(await late.locator("#final-h").textContent() === places[0], "a fresh load of the group page shows the final card");
  ok(!(await late.getByRole("button", { name: /^Add mine/ }).count()), "after the lock nobody is asked to answer");
  const finalBody = (await late.locator("main").innerText()).match(privateRe);
  ok(!finalBody, "final group page shows no private value");
  await noHScroll(late, "final group page");
  checkRecordedViews("at the end");
} catch (e) {
  failure = e;
} finally {
  for (const c of contexts) await c.close().catch(() => {});
  await browser.close();
  await mock.stop();
  await site.close();
  if (!keep) rmSync(tmp, { recursive: true, force: true });
  else console.log("kept build in", out);
}

const s = mock.stats;
console.log(`mock: ${s.connections} sockets, ${s.mutations} mutations (${s.failedMutations} refused), ${s.queries} query runs, ${s.transitions} transitions`);
if (s.httpRequests.length) errors.push("unexpected HTTP requests to Convex:\n" + s.httpRequests.join("\n"));
if (mock.problems.length) errors.push("mock backend problems:\n" + mock.problems.join("\n"));
if (expected.length) errors.push("expected console errors that never came: " + expected.join(", "));
if (failure) { console.error(String(failure.stack ?? failure)); if (errors.length) console.error("Also:\n" + errors.join("\n")); process.exit(1); }
if (errors.length) { console.error("Errors:\n" + errors.join("\n")); process.exit(1); }
if (knownBugs.length) console.log(`${knownBugs.length} known product bug(s) pinned above (KNOWN PRODUCT BUG lines); they don't fail the run.`);
console.log("PASS: live-mode walk, no console errors");
