# Venue sources

STATUS: NOT VERIFIED. Network fetches failed in this session (www.lib.berkeley.edu and www.openstreetmap.org did not resolve; they are outside the allowed network domains), so no page, menu or API was fetched. Under the "never invent a fact" rule, venues.json holds only the 9 names and addresses carried over from /home/user/defuse/venues.json. Every other field (coordinates, price, hours, diets, allergens, laptop_friendly, source_url, checked) is null or empty.

The old file's `typical_usd`, `open` and `tags` values were dropped because they were unsourced. `kind` is a guess from the old tags ("coffee"/"boba" -> cafe, else restaurant). No free campus spaces were added, because their hours cannot be confirmed.

| Name | Confirmed | Source | Uncertain |
|---|---|---|---|
| Caffe Strada | nothing | none | everything; address is from the old file |
| Free Speech Movement Café | nothing | none | A web search snippet says Moffitt Library is "temporarily closed" for renovation (expected to reopen in 2026). The café may be closed or moved. Not fetched; unconfirmed. |
| Café Milano | nothing | none | everything |
| Imm Thai Street Food | nothing | none | everything |
| Tako Sushi | nothing | none | the old address was only "Durant Ave" and the venue may no longer exist |
| Top Dog | nothing | none | everything |
| Yali's Café | nothing | none | everything |
| Chipotle | nothing | none | everything |
| Sweetheart Café | nothing | none | everything |

To finish: allow www.lib.berkeley.edu, www.openstreetmap.org, nominatim.openstreetmap.org (max 1 request/second, User-Agent "defuse-venue-list/1.0", no email) and the venue sites in the session network settings, then rerun.
