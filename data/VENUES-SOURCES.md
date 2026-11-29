# Venue sources

**Scope note (2026-11-28):** WebFetch was blocked, so every new entry rests on search-result text only (not the venue's own page); the free outdoor spaces are weakly sourced (see below), and no new venue has a price list beyond the snippets noted. The original 9 entries are unchanged and still unverified (no search showed any closed; Caffè Strada appeared on a campus coffee list).

**Status: estimates, not verified.** This session's network reaches package registries and GitHub only; map data (OpenStreetMap), the library hours pages and venue sites did not resolve, so nothing could be confirmed from a fetched source. The app labels every price, opening time and walk time from this file as an estimate.

| Place | Kind | Where the values come from | Uncertain |
|---|---|---|---|
| Caffe Strada | café | price, tags, hours: the hackathon list (`venues.json`, 2026-11-19) | all values |
| Café Milano | café | hackathon list | all values |
| Sweetheart Café | café | hackathon list ("dairy" tag) | all values |
| Yali's Café | café | hackathon list ("vegetarian options" tag) | all values |
| Top Dog | restaurant | hackathon list ("meat-only" tag) | all values |
| Chipotle (Telegraph) | restaurant | hackathon list ("vegetarian options" tag) | all values |
| Imm Thai Street Food | restaurant | hackathon list ("peanut" tag) | all values |
| MLK Jr. Student Union | free | campus building with open seating | hours not listed; check before you go |
| Memorial Glade | free | open lawn on campus | outdoors; weather |

## Added 2026-11-28 (search-result evidence; "checked" = 2026-11-28)

| Place | Confirmed (by search-result text) | Source | Estimates / caveats |
|---|---|---|---|
| Gold Bean Cafe | name; 2131 Durant Ave (several listings; one directory said 2503 Hearst Ave, unresolved); hours Mon-Fri 7-18, Sat 8-18, Sun 9-18; bagels, coffee | https://order.online/store/-23128161/ | no prices seen -> null; hours may differ; walk estimated from the address |
| Northside Cafe | name; 1878 Euclid Ave; breakfast wrap from $7.95 | https://places.singleplatform.com/northside-cafe-9/menu | price 10 = wrap plus a drink, estimate; hours null; walk estimated |
| Mezzo | name; 2442 Telegraph Ave (listings also say 2438); breakfast burrito $9.00, house coffee $3.50, chef's salad $15.95; salads, sandwiches, soups | https://www.toasttab.com/local/order/mezzo | price 13 = burrito + coffee, estimate; hours conflicted (8-20 vs 11-21) -> null; walk estimated |
| Bongo Burger (Dwight) | name; 2505 Dwight Way; Bongo Salad $6.95, hummus sandwich $7.45, mushroom burger $7.45 (older listing), Persian plate $15.45; Persian (lamb) burger, black bean burger, falafel wrap; Kabab Wrap labelled halal | https://www.visitberkeley.com/directory/bongo-burger/ (address/$ also in Berkeley Law guide, https://www.law.berkeley.edu/wp-content/uploads/archive/2023/08/places-to-eat-2023.pdf) | price 10 estimated from those items; hours conflicted -> null; only the wrap is stated halal, so "halal" not tagged; "meat" tag from the lamb burger; walk estimated |
| iniBurger | name; 2114 Center St; all proteins halal, vegetarian/vegan/gluten-free options; hours 10:30-21 daily, to 22 Fri/Sat (listings differ slightly) | https://startpage.mapquest.com/us/california/iniburger-778148951 (hours also https://www.ezcater.com/catering/iniburger-5) | no item prices seen -> null; hours rounded to whole hours (11-21, Fri/Sat 11-22); "beef" tag from the smash-burger description; walk estimated |
| Sliver Pizzeria (Telegraph) | name; 2468 Telegraph Ave; separate vegan menu; online ordering 11:00-22:10, one listing 11-22:30; Berkeley Law guide level "$" | https://order.online/store/-518599/ | price 10 from "$" level (no slice price seen; whole pizza $21 on an old listing); hours 11-22 estimate; vegetarian inferred from vegan menu; walk estimated |
| Muracci's Japanese Curry & Grill | name; 2428 Telegraph Ave; curry/katsu/ramen; Berkeley Law guide level "$$" | https://visitberkeley.com/directory/muraccis | price 18 from "$$" level; hours conflicted (Tue-Sun 12-20 vs daily 11-21) -> null; walk estimated |
| Steve's Korean BBQ | name; 2521 Durant Ave; level "$" | Berkeley Law guide (link above), 2023 | price 10 from "$"; guide is from 2023, may be closed; hours null; walk estimated |
| Thai Basil | name; 2519 Durant Ave; level "$$" | Berkeley Law guide (link above), 2023 | price 18 from "$$"; the guide gives 2519 Durant to two restaurants, so the address may be a typo; guide marks "V" (probably vegetarian options) but not confirmed, so no diet tag; hours null |
| McLaughlin Hall West Plaza | outdoor area with tables, "pleasant dining environment" | https://life.berkeley.edu/outdoor-dining-spots (via search summary) | no source says outside food is allowed or gives hours; walk and exact location estimated |
| Stanley Hall Patio | listed as an outdoor dining spot | same | same caveats |
| Tables outside Wurster Hall | "tables outside Wurster Library" listed as an outdoor dining spot | same | same caveats; name inferred from "Wurster Library" |
| Razan's Organic Kitchen | name; 2119 Kittredge St; clearly marked menu with many vegan dishes; Mon-Sat 11-20, closed Sunday (third-party listing) | https://spinach.guide/venues/razan-s-organic-kitchen-116610/ | no price seen -> null; hours from one third-party listing, estimate; "vegan" diet tag from "many vegan dishes"; walk estimated |
| Wrap N Roll | name; 2493 Telegraph Ave; listed fully halal, no alcohol | https://app.zabihah.com/restaurants/cbaab971-7767-11ef-95ae-6045bdeb9f57/wrap-n-roll-berkeley-ca | no price, hours or menu seen -> null, no "serves" tags; walk estimated |
| Mount Everest | name; 2598 Telegraph Ave; chicken entrees $16.99 (saag, daal, karahi, korma, vindaloo) | https://www.toasttab.com/local/order/mteverestberkeley | price 17 from the entree price, estimate; hours null; no diet tags (source does not say); walk estimated |
| Bear's Ramen House | name; 2521 Durant Ave; ramen "around $18 and up"; online ordering window 11:00-1:40 | https://order.online/store/-28114/ | price 18 estimate; hours null (ordering window only); walk estimated |
| Bansho Ramen | name; 2502 Telegraph Ave; deep-fried pork dumplings $9.00; online ordering 11:30-20:10 | https://order.online/store/-1456772 | no meal price seen -> null (dumplings are a side); hours null (ordering window only); "pork dumplings" in serves from the item name; walk estimated |
| 723 Tea Station | name; 2431B Durant Ave; Mon-Sun 11-23 (Spoon University); tea drinks, fried cuttlefish balls, takoyaki | https://spoonuniversity.com/reviews/723-tea-station/ | no prices seen -> null; hours from one review page, estimate; walk estimated; cuttlefish and takoyaki are in serves so seafood filters apply, no allergy claim made |
| Crave Subs | name; 2136 Center St; value items start at $8.99; Mon/Tue 10-18:30 only seen | https://frankiapp.com/business/crave-subs-226705.md | price 9 is the lowest listed item, estimate; hours null (only two days seen); walk estimated | **Relay review: price set to null** (the $8.99 is the cheapest item, not a typical meal; a floor would pass a budget check it shouldn't).
| Sandwich Zone | name; 2117 Kala Bagai Way; takeaway and delivery | https://www.mapquest.com/us/california/sandwich-zone-42452297 | no price or hours seen -> null; walk estimated |
| Gardner (Main) Stacks group study rooms | Doe Library; rooms seat 4-5 (small) or 8-10 (large); reserved with a UCB ID, up to 2 hours ahead; keys from Doe's Main Circulation Desk | https://berkeley.libcal.com/reserve/gardner | hours null; the search summary did not say who may book beyond "per UCB ID", so check eligibility; Doe allows lidded drinks only (earlier note, https://ue.berkeley.edu/node/682), so it is a study space, not a place to eat; walk estimated |

## Added 2026-11-28, third round (search-result evidence only; "checked" = 2026-11-28)

| Place | Confirmed (by search-result text) | Source | Estimates / caveats |
|---|---|---|---|
| Dumpling Express | name; 2328 Bowditch St; price level "$"; dumplings $9 for 12 (third-party listing); fried shrimp $6.50, seaweed salad $7.00 | https://order.online/store/-251629 (also https://visitberkeley.com/directory/dumpling-express) | price 10 estimate; hours null (conflicting: Mon 12-19 and Sunday closed, 12-19:45, or an older 11-21:30); no diet tags; shrimp is a side so no "prominent" tag; walk estimated |
| Chengdu Style Restaurant | name; 2600 Bancroft Way; Mapo Tofu $14.95, Stir-Fried Cauliflower $14.95, rice $1.50; hours daily 11-21 | https://spoonuniversity.com/place/chengdu-style-restaurant (prices: https://threebestrated.com/chinese-restaurants-in-berkeley-ca) | price 15 from the entree prices (undated page), estimate; hours from one listing, estimate; no diet tags; walk estimated |
| La Burrita | name; burritos and salads; listings conflict on address (1832 Euclid Ave vs 2530 Durant Ave); steak fajita salad $7.49 (old listing) | https://www.visitberkeley.com/directory/la-burrita | address unresolved (Euclid used; it may be a separate "Express" location); no current price -> null; hours conflicted (11-20 vs 10:30-20:30) -> null; walk estimated for the Euclid address; no diet tags |
| D'Yar Mediterranean Cuisine | name; 2511 Durant Ave; chicken shawarma plate, falafel, falafel wrap, lamb kabob plate; Beef Kebab Plate around $15 (one listing); directory hours 11-22 | https://visitberkeley.com/directory/dyar-mediterranean-cuisine | price 15 estimate; hours 11-22 estimate (other listings differ by an hour or more); halal claims conflict between listings, no vegetarian claim seen -> no diet tags; walk estimated |
| Stanley Hall indoor tables | a campus blog post (Mar 2025) says Stanley Hall is open to students and staff weekdays 7-18 with small tables on most floors | https://visit.berkeley.edu/news/study-spot-suggestions-campus | hours Mon-Fri 7-18 estimate; the building's own page limits access to authorized people 18-7, so check access; blog is not official; no source on eating rules; walk estimated |

## Added 2026-11-29, fourth round (search-result evidence only; "checked" = 2026-11-29)

| Place | Confirmed (by search-result text) | Source | Estimates / caveats |
|---|---|---|---|
| Vegan India | name; 2400 Telegraph Ave; active online ordering listing with upfront item pricing (no items or prices in the snippet) | https://ubereats.com/store/vegan-india-telegraph/atdda3RnTGKPjNfE-yf6Bg | no price seen -> null; hours conflicting menu windows (11-22, lunch 11-15:45, evening from 16) -> null; diet tags "vegan" and "vegetarian" come from the name only; no date on the listing, so open status in 2025-26 is inferred from it being live; walk estimated |
| Sharetea | name; 2328 Telegraph Ave; Thai Pearl Milk Tea and Taro Pearl Milk Tea $8.70, Coffee Milk Tea $8.70; online ordering 11:00-21:45 | https://order.online/store/-2373774 | price 9 is one drink, estimate (listing prices may include delivery markup); hours null (ordering window only); "dairy" prominent from the milk teas; walk estimated |
| Taqueria Extra Truck #2 | name; 2600 Telegraph Ave; Classic Burrito $8.49, Bean & Cheese Burrito $7.49, Bowl Burrito $12.49, #1 Super Burrito $14.99; online ordering 10:00-19:40 | https://order.online/store/taqueria-extra-truck-2-32243489 | price 9 from the classic burrito, estimate; hours null (ordering window only); a food truck, so the spot may vary; no diet tags; walk estimated |

**Not added (fourth round):** no Northside (Euclid/Hearst/LeRoy) breakfast or coffee place other than Northside Cafe with a source showing it open (Brewed Awakening, 1807 Euclid, is listed closed as of May 2026; Cafe Réveille, 760 Hearst, is far and had no hours); no new free indoor campus space (Berkeley Law's Steinhart Courtyard tables are outdoors, with the law school's page calling them a popular spot for outside study and dining, so not indoor; no source gave food rules for the student center lounges; the campus pages did not resolve in fetch); other Mexican places (Cholita Linda at 2000 Kala Bagai Way had no taco or burrito prices; Ole Ole Burrito Express only a "$$" level; Gordo Taqueria no prices).

**Not added (third round):** no Northside breakfast spot beyond Northside Cafe (Cafe Réveille, 760 Hearst, is far; Abe's Cafe showed closed; Cafe Durant has conflicting hours and a reviewer found it closed); no vegetarian/vegan restaurant near campus with a source showing it open in 2025-26 (Cha-Ya, The Butcher's Son are on Shattuck or University, a long walk); Cal Gyros (same address as Thai Basil).

**Not added (2026-11-28 second round):** no bakery (Fournée, 2912 Domingo, is too far and had no hours; U-Cafe had no address; Tartine no address); Moffitt Library (sources conflict on whether it is closed); TP Tea, Sharetea, Kuboba Spot, Plentea (more boba than needed, hours conflicted); D'Yar (one listing says all halal, another partially halal); Cal Gyros (same 2519 Durant address as Thai Basil); Ike's, Cheese 'n Stuff (no address or hours); no second free campus space had a source saying outside food or seating is allowed.

**Not added:** Reyna's Vegan Pizzeria (2518 Durant; only one Uber Eats mention, not found again), Cafe Durant (page looked like filler), Gypsy's Trattoria (same 2519 Durant address as Thai Basil), Jaffa Coffee Roasters (1701 University Ave, too far), Belmo Cafe (1160 University), Fava, Delah, Mind, V&A (no address in results). Library spaces: Doe/Main Stacks now allow lidded drinks only (Feb 2025 announcement, https://ue.berkeley.edu/node/682), Moffitt's reopening and food rules not found, so none were added as free spaces. MLK Student Union food rules also not found (existing entry unchanged).

Walk times are estimates from Sather Gate by street distance, not measured.

**Left out of the web list:**
- Free Speech Movement Café (Moffitt Library): a search result said Moffitt is temporarily closed for renovation. Not confirmed either way, so it is not offered.
- Tako Sushi: the hackathon list had only "Durant Ave" and no number; could not confirm the place exists.

**To verify (Needs Ryan or a session with wider network access):** each place's current hours and a typical price from its menu, coordinates from OpenStreetMap (Nominatim: at most 1 request per second, a descriptive User-Agent, no bulk), and library hours from lib.berkeley.edu for the current semester.

**Removed by the main session:** Yogurt Park (one listing showed it closed; sending a group to a closed place is worse than not listing it).
