import { useEffect, useState } from "preact/hooks";
import { errorText, type Backend } from "./backend";
import { keysFor, saveKeys } from "./device";
import { Notice, Spinner } from "./ui";

/**
 * A private link only takes effect if it opens something that exists (saved answers, or a plan's organiser controls),
 * and only after the person says it's theirs. A made-up key from someone else's link is never kept, so answers can't be
 * saved under a key that person chose (SECURITY-REVIEW B1).
 */
export function ClaimLink(p: { be: Backend; kind: "me" | "o"; groupKey: string; key: string; memberKey?: string; onDone: () => void }) {
  const [state, setState] = useState<"checking" | "ok" | "none" | "error">("checking");
  const [memberOk, setMemberOk] = useState(false);
  const [err, setErr] = useState("");
  const existing = keysFor(p.groupKey);

  useEffect(() => {
    (async () => {
      try {
        if (p.kind === "me") {
          setState((await p.be.myEntry(p.key)) ? "ok" : "none");
        } else {
          const ov = await p.be.organiserView(p.key);
          if (!ov) return setState("none");
          setMemberOk(!!p.memberKey && !!(await p.be.myEntry(p.memberKey)));
          setState("ok");
        }
      } catch (e) {
        setErr(errorText(e));
        setState("error");
      }
    })();
  }, [p.be, p.kind, p.key, p.memberKey]);

  if (state === "checking") return <Spinner label="Checking the link…" />;
  if (state === "error") return <Notice tone="warn">{err}</Notice>;
  if (state === "none")
    return (
      <section class="card">
        <h1>This private link doesn't open anything</h1>
        <p>{p.kind === "me" ? "There are no saved answers behind it." : "It doesn't open a plan's organiser controls."} If someone sent it to you, it isn't yours. You can still open the plan and answer for yourself.</p>
        <a class="btn primary" href={`#/g/${p.groupKey}`} onClick={p.onDone}>Open the plan</a>
      </section>
    );

  const replacing = p.kind === "me" ? existing.memberKey && existing.memberKey !== p.key : existing.organiserKey && existing.organiserKey !== p.key;
  const accept = () => {
    if (p.kind === "me") saveKeys(p.groupKey, { memberKey: p.key });
    else saveKeys(p.groupKey, { organiserKey: p.key, ...(memberOk ? { memberKey: p.memberKey } : {}) });
    p.onDone();
  };
  return (
    <section class="card">
      <h1>{p.kind === "me" ? "This link opens saved answers" : "This link opens a plan's organiser controls"}</h1>
      <p>Only continue if {p.kind === "me" ? "they're yours" : "you made this plan"}. Anyone with this link can {p.kind === "me" ? "read and change these answers" : "change or delete the plan"}.</p>
      {replacing && <Notice tone="warn">This phone already has {p.kind === "me" ? "other answers" : "other organiser controls"} for this plan. Continuing switches to the ones in this link.</Notice>}
      <div class="row">
        <button class="btn primary" onClick={accept}>{p.kind === "me" ? "They're mine, continue" : "It's my plan, continue"}</button>
        <a class="btn quiet" href={`#/g/${p.groupKey}`} onClick={p.onDone}>Cancel</a>
      </div>
    </section>
  );
}
