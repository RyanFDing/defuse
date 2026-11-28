"""Runs the Python reference scripts on a batch of cases from stdin and prints the results as JSON.
Used by test/parity.test.ts. Each case: {"people": [...], "venues": [...], "messages": [...], "names": [...]}"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import pool, filter_venues, leakcheck

def filtered(p, vs):
    ok = sorted([v for v in vs if filter_venues.fits(v, p)], key=lambda v: v["typical_usd"])[:3]
    return [{"name": v["name"], "address": v["address"], "price_level": "$" if v["typical_usd"] < 12 else "$$",
             "reason": filter_venues.REASONS[i % len(filter_venues.REASONS)]} for i, v in enumerate(ok)]

out = []
for c in json.load(sys.stdin):
    pooled = pool.pool(c["people"])
    out.append({"pooled": pooled, "venues": filtered(pooled, c["venues"]),
                "leaks": [leakcheck.check(m, c["people"], c.get("names", [])) for m in c["messages"]]})
json.dump(out, sys.stdout)
