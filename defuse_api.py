#!/usr/bin/env python3
"""defuse_api.py: drive a Defuse plan as its organiser, from a script or a Grok Bot computer. Python stdlib only.

Set DEFUSE_API to the backend's HTTP address (https://<deployment>.convex.site). The organiser key is kept in
.defuse_plan.json next to this file. Never post that key or the organiser link anywhere: it controls the plan.

  python3 defuse_api.py create --title "CS 61B session" --name Sam --size 5   # prints the group link to paste in the chat
  python3 defuse_api.py status                                                # answered count, places and votes; never anyone's answers
  python3 defuse_api.py show [--confirm-few]                                  # show places to the group
  python3 defuse_api.py lock 2                                                # lock place 2 as the plan
"""
import argparse, json, os, sys, urllib.request, urllib.error

STATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".defuse_plan.json")

def call(path, body):
    base = os.environ.get("DEFUSE_API", "").rstrip("/")
    if not base:
        sys.exit("Set DEFUSE_API to the backend's https://<deployment>.convex.site address.")
    req = urllib.request.Request(base + path, data=json.dumps(body).encode(), headers={"content-type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        return json.load(e)

def key():
    if not os.path.exists(STATE):
        sys.exit("No plan yet: run create first.")
    return json.load(open(STATE))["organiser_key"]

def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("create"); c.add_argument("--title", required=True); c.add_argument("--name", required=True); c.add_argument("--size", type=int, required=True)
    sub.add_parser("status")
    s = sub.add_parser("show"); s.add_argument("--confirm-few", action="store_true")
    l = sub.add_parser("lock"); l.add_argument("place", type=int)
    a = ap.parse_args()
    if a.cmd == "create":
        r = call("/api/plans", {"title": a.title, "organiser_name": a.name, "size": a.size})
        if "error" in r: sys.exit(r["error"])
        fd = os.open(STATE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)  # private from the first byte
        with os.fdopen(fd, "w") as f:
            json.dump({"organiser_key": r["organiser_key"], "group_link": r["group_link"]}, f)
        print("Paste this in the group chat:", r["group_link"])
    elif a.cmd == "status":
        print(json.dumps(call("/api/plans/status", {"organiser_key": key()}), indent=2))
    elif a.cmd == "show":
        print(json.dumps(call("/api/plans/show", {"organiser_key": key(), "confirm_few": a.confirm_few}), indent=2))
    elif a.cmd == "lock":
        print(json.dumps(call("/api/plans/lock", {"organiser_key": key(), "place": a.place}), indent=2))

if __name__ == "__main__":
    main()
