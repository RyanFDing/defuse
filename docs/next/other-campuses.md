# Next: other campuses

Design note only; nothing is built. Status 2026-11-28.

## What's Berkeley-specific today
- `data/venues.json`: a curated list near Sather Gate, with walk times measured from it.
- The words "Near UC Berkeley campus only, for now" on the landing page and plan header.
- Time zone: plans, the calendar file and quiet hours use America/Los_Angeles.

## Proposal
1. **Venue packs per campus:** `data/venues/<campus>.json` with the same schema, plus a campus record `{ id, name, anchor: "Sather Gate", tz }`. The plan stores the campus id; the filter and walk labels read the anchor name.
2. **Who curates:** one student per campus adds 20-40 places with a source link each, following `data/VENUES-SOURCES.md`. Unknown prices stay "Price not listed"; free campus spots are the safety net when nothing fits.
3. **Optional open-data lookup** (F4): if a campus has no curator, read nearby cafés and restaurants from OpenStreetMap through a cached server-side job, after checking its usage policy. Never invent a price: places from open data have no price and never pass a budget check. They must not change the *shape* of the list: the number of places shown stays the same whether or not a group has a budget (fill from free spots), so a shorter list never hints that someone set a limit (`docs/reviews/PSYCH-LATE-REVIEW.md` M5).
4. **Time zones:** store the campus tz on the plan and use it in the window label, the calendar file and the agent's quiet hours (today these assume Berkeley).

## Order
Stanford next (same time zone, hackathon partner campus), then one East Coast campus to exercise time zones.

## Risks
- A thin venue list makes "No places match yet" common, and an empty result in a small group hints that someone's limit is tight. Every plan should always include at least one free campus spot, whatever the answers, so free spots never signal a tight budget. Free campus spots must exist for every campus before it launches.
- Curated prices go stale. Show "checked <month>" per place and re-check each term.

## Cheapest test
Ship Stanford with 20 places and 3 free spots; run five real plans; count how often nothing fits.
