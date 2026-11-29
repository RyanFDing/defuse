import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { KEY_RE } from "../../src/core/keys";
import { About } from "./About";
import { backend, CONVEX_URL, type Backend } from "./backend";
import { Create } from "./Create";
import { ClaimLink } from "./ClaimLink";
import { Landing } from "./Landing";
import { PlanPage } from "./Plan";
import { SamplePage } from "./Sample";
import { SimPage } from "./Sim";
import { Spinner } from "./ui";
import "./styles.css";

type Route =
  | { name: "home" } | { name: "new"; params: URLSearchParams } | { name: "plan"; groupKey: string }
  | { name: "claim"; kind: "me" | "o"; groupKey: string; key: string; memberKey?: string }
  | { name: "sample" } | { name: "sim" } | { name: "about" } | { name: "bad" };

/** Private links (#/me/…, #/o/…) are taken out of the address bar at once, then checked before this phone keeps their keys (SECURITY-REVIEW B1). */
function parse(): Route {
  const h = location.hash.replace(/^#/, "") || "/";
  const [path, query = ""] = h.split("?");
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return { name: "home" };
  if (parts[0] === "new") return { name: "new", params: new URLSearchParams(query) };
  if (parts[0] === "sample") return { name: "sample" };
  if (parts[0] === "sim") return { name: "sim" };
  if (parts[0] === "about") return { name: "about" };
  if (parts[0] === "g" && KEY_RE.test(parts[1] ?? "")) return { name: "plan", groupKey: parts[1] };
  if ((parts[0] === "me" || parts[0] === "o") && parts[1]) {
    const [g, k, m] = parts[1].split(".");
    if (KEY_RE.test(g) && KEY_RE.test(k) && (!m || KEY_RE.test(m))) {
      history.replaceState(null, "", `#/g/${g}`);
      return { name: "claim", kind: parts[0] as "me" | "o", groupKey: g, key: k, memberKey: m };
    }
  }
  return { name: "bad" };
}

function App() {
  const [route, setRoute] = useState<Route>(parse);
  const [be, setBe] = useState<Backend | null>(null);
  useEffect(() => {
    // Each screen gets its own title, and focus moves to the new content, so screen readers announce the change.
    const titles: Record<Route["name"], string> = { home: "Defuse: plan the meetup, keep the awkward part out of the group chat", new: "Start a plan · Defuse", plan: "Plan · Defuse",
      claim: "Private link · Defuse", sample: "Sample run · Defuse", sim: "Group-chat simulator · Defuse", about: "Privacy · Defuse", bad: "Link not complete · Defuse" };
    document.title = titles[route.name];
  }, [route.name]);
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0); requestAnimationFrame(() => document.getElementById("main")?.focus({ preventScroll: true })); };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { backend().then(setBe); }, []);

  return (
    <>
      <button class="skip" onClick={() => document.getElementById("main")?.focus()}>Skip to content</button>
      <nav class="top">
        <a class="brand" href="#/">defuse<span>.</span></a>
        <a href="#/about">Privacy</a>
      </nav>
      {!CONVEX_URL && route.name !== "sample" && route.name !== "sim" && route.name !== "plan" && (
        <div class="banner" role="note">
          Sample mode. This copy has no server yet, so a plan you start here lives only in this browser and can't be opened on another phone. <a href="#/sample">See the sample run</a>
        </div>
      )}
      {!CONVEX_URL && route.name === "plan" && (
        <div class="banner" role="note">
          This copy of Defuse has no server yet, so plans only open on the phone that made them.
        </div>
      )}
      <main id="main" tabIndex={-1}>
        {route.name === "home" && <Landing />}
        {route.name === "about" && <About />}
        {route.name === "sample" && <SamplePage />}
        {route.name === "sim" && <SimPage />}
        {route.name === "bad" && (
          <section class="card empty-state">
            <h1>That link doesn't look complete</h1>
            <p>Ask whoever sent it to copy it again, or start your own plan.</p>
            <a class="btn primary" href="#/new">Start a plan</a>
          </section>
        )}
        {(route.name === "new" || route.name === "plan" || route.name === "claim") && !be && <Spinner />}
        {route.name === "claim" && be && <ClaimLink be={be} {...route} onDone={() => setRoute({ name: "plan", groupKey: route.groupKey })} />}
        {route.name === "new" && be && <Create be={be} params={route.params} />}
        {route.name === "plan" && be && <PlanPage be={be} groupKey={route.groupKey} onAfterDelete={() => (location.hash = "#/")} />}
      </main>
      <footer class="foot">
        <p>Free. No account. Gone after 7 days. Near UC Berkeley campus only, for now. <a href="#/about">About and privacy</a> · <a href="https://github.com/RyanFDing/defuse" target="_blank" rel="noopener noreferrer">Source</a></p>
      </footer>
    </>
  );
}

// A tab half scrolled out of its row scrolls fully into view on keyboard focus (not on a tap), so its focus ring isn't cut off (uses the row's scroll-padding).
addEventListener("focusin", (e) => { const t = e.target as HTMLElement; if (t.closest?.(".tabs") && t.matches(":focus-visible")) t.scrollIntoView({ block: "nearest", inline: "nearest" }); });
render(<App />, document.getElementById("app")!);
