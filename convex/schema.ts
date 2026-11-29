import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Keys are stored as SHA-256 hashes only (src/core/keys.ts).
export default defineSchema({
  plans: defineTable({
    groupHash: v.string(),
    organiserHash: v.string(),
    settings: v.any(), // PlanSettings, checked by validateSettings
    status: v.union(v.literal("collecting"), v.literal("voting"), v.literal("final")),
    round: v.number(),
    published: v.any(), // Published | null: the only thing the group link can read
    publishedAt: v.number(),
    final: v.any(), // { option_id, window } | null
    customVenues: v.any(), // Venue[], never sent to any browser
    changedSince: v.optional(v.array(v.string())), // hashes of people whose answers changed since the last showing
    updateAt: v.optional(v.number()), // a waiting update publishes at this full hour (PRO-BAR B2)
    votesReset: v.optional(v.boolean()), // no longer written (SECURITY-REVIEW-3 m2); kept so older rows still validate
    publishedFrom: v.optional(v.array(v.string())), // hashes whose answers went into the places shown; never sent to a browser
    inserted: v.optional(v.number()), // answers ever added, from a hidden random start; what the answer cap counts
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_group", ["groupHash"])
    .index("by_organiser", ["organiserHash"])
    .index("by_expires", ["expiresAt"]),
  // What changes on every save or update request, kept off the plan document so the group's live page isn't re-sent on each
  // save (live review H1). Never read by groupView or the preview.
  planState: defineTable({
    planId: v.id("plans"),
    inserted: v.number(),
    changedSince: v.array(v.string()),
    publishedFrom: v.optional(v.array(v.string())),
    updateAt: v.optional(v.number()),
    priced: v.optional(v.boolean()),
    customVenues: v.optional(v.any()), // Venue[] the organiser added (SECURITY-REVIEW-6 m2)
  }).index("by_plan", ["planId"]),
  // Rate-limit counters, one row per name and time window; IPs are stored only as SHA-256 (live review M2). Purged hourly.
  rateCounters: defineTable({ key: v.string(), windowStart: v.number(), count: v.number() })
    .index("by_key", ["key"])
    .index("by_window", ["windowStart"]),
  entries: defineTable({
    planId: v.id("plans"),
    memberHash: v.string(),
    entry: v.any(), // Entry, checked by validateEntry; readable only with the member's own key
    updatedAt: v.number(),
    countedAt: v.optional(v.number()), // an update that changed nothing still counted this answer (SECURITY-REVIEW-6 m3)
    voteOnly: v.optional(v.boolean()), // saved only so its owner could vote; not counted as an answer
  })
    .index("by_member", ["memberHash"])
    .index("by_plan", ["planId"]),
  // The group-chat agent's own state (one row): which plans it runs, member keys per handle, held messages.
  // Off unless the relay is configured (docs/IMESSAGE-SETUP.md).
  agentState: defineTable({ key: v.string(), state: v.any(), seen: v.any(), handled: v.array(v.string()), sent: v.optional(v.any()) }).index("by_key", ["key"]),
  votes: defineTable({
    planId: v.id("plans"),
    memberHash: v.string(),
    optionId: v.string(),
    round: v.number(),
  })
    .index("by_plan", ["planId"])
    .index("by_plan_member", ["planId", "memberHash"]),
});
