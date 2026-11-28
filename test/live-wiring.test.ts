// @vitest-environment edge-runtime
// Runs the site's live-backend wiring (web/src/backend.ts wrapClient) against the real Convex functions on
// convex-test, so argument names and shapes between the browser and convex/plans.ts are checked.
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { describe, expect, it } from "vitest";
import schema from "../convex/schema";
import { newKey } from "../src/core/keys";
import { errorText, wrapClient, type ClientLike } from "../web/src/backend";

const modules = import.meta.glob("../convex/**/*.{ts,js}");

describe("browser → Convex wiring", () => {
  it("runs the whole flow through the same calls the site makes", async () => {
    const t = convexTest(schema, modules);
    const client: ClientLike = {
      query: (ref, args) => (t.query as any)(ref, args),
      mutation: (ref, args) => (t.mutation as any)(ref, args),
      onUpdate: (ref, args, cb, onError) => { (t.query as any)(ref, args).then(cb, onError); return () => {}; },
    };
    const be = wrapClient(client, anyApi);
    const g = newKey(), o = newKey(), m1 = newKey(), m2 = newKey();
    await be.createPlan({ groupKey: g, organiserKey: o, settings: { title: "Review", organiser_name: "Sam", size: 4, days: ["2026-12-03"], from_hour: 10, to_hour: 22, session_hours: 2 } });
    await be.saveEntry({ groupKey: g, memberKey: m1, entry: { budget: 15, avoid: ["dairy"] } });
    await be.saveEntry({ groupKey: g, memberKey: m2, entry: { diet: ["vegetarian"] } });
    await be.saveEntry({ groupKey: g, memberKey: newKey(), entry: {} });
    expect(await be.myEntry(m1)).toMatchObject({ budget: 15, avoid: ["dairy"] });
    expect((await be.organiserView(o))?.answered).toBe(3);
    expect(await be.addPlace({ organiserKey: o, place: { name: "Corner Café", typical_usd: 6 } })).toEqual({ message: "Added. Places are checked when you show options." });
    expect(await be.showOptions({ organiserKey: o })).toEqual({ ok: false, needsConfirm: 3 });
    expect(await be.showOptions({ organiserKey: o, confirmFew: true })).toEqual({ ok: true });
    const view = await new Promise<any>((res, rej) => be.watchGroup(g, res, rej));
    expect(view.options.length).toBeGreaterThan(0);
    await be.vote({ groupKey: g, memberKey: m1, optionId: view.options[0].id });
    await be.lockPlan({ organiserKey: o, optionId: view.options[0].id });
    await be.deleteEntry(m2);
    await be.deletePlan(o);
    expect(await new Promise((res, rej) => be.watchGroup(g, res, rej))).toBeNull();
  });

  it("shows the server's message, not a generic error", async () => {
    const t = convexTest(schema, modules);
    const be = wrapClient({ query: (r, a) => (t.query as any)(r, a), mutation: (r, a) => (t.mutation as any)(r, a), onUpdate: () => () => {} }, anyApi);
    const err = await be.createPlan({ groupKey: newKey(), organiserKey: newKey(), settings: { title: "Cheap eats", organiser_name: "Sam", size: 3, days: ["2026-12-03"], from_hour: 10, to_hour: 22, session_hours: 2 } }).catch((e) => e);
    expect(errorText(err)).toMatch(/name can't include them/);
  });
});
