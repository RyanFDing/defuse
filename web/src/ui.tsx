import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { copy } from "./util";

export function Chip(p: { on: boolean; onClick: () => void; children: ComponentChildren; label?: string }) {
  return (
    <button type="button" class={`chip${p.on ? " on" : ""}`} aria-pressed={p.on} aria-label={p.label} onClick={p.onClick}>
      {p.children}
    </button>
  );
}

export function CopyButton(p: { text: string; children: ComponentChildren; kind?: "primary" | "quiet"; done?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <>
      <button type="button" class={p.kind === "quiet" ? "btn quiet" : "btn primary big"} onClick={async () => setState((await copy(p.text)) ? "ok" : "fail")}>
        {state === "ok" ? p.done ?? "Copied" : p.children}
      </button>
      {state === "fail" && (
        <p class="small">
          Couldn't copy. Press and hold to copy it: <span class="linktext">{p.text}</span>
        </p>
      )}
      <span class="sr-only" aria-live="polite">{state === "ok" ? "Copied" : ""}</span>
    </>
  );
}

export function Notice(p: { tone?: "info" | "warn" | "ok"; children: ComponentChildren }) {
  return (
    <div class={`notice ${p.tone ?? "info"}`} role={p.tone === "warn" ? "alert" : "status"}>
      {p.children}
    </div>
  );
}

/** Shows only after 300 ms, so fast loads don't flash a loader (PRO-BAR gap 11). */
export function Spinner(p: { label?: string }) {
  const [shown, setShown] = useState(false);
  const [slow, setSlow] = useState(false);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 300);
    const s = setTimeout(() => setSlow(true), 8000); // a phone on bad wifi shouldn't see a spinner forever with no word (0700-review M2)
    const o = setTimeout(() => setStuck(true), 30000); // and after 30 s, a way out (QA-PASS-2 m8)
    return () => { clearTimeout(t); clearTimeout(s); clearTimeout(o); };
  }, []);
  if (!shown) return <p class="loading" aria-busy="true" />;
  return (
    <>
      <p class="loading" role="status">
        <span class="dot" aria-hidden="true" /> {p.label ?? "Loading…"}
      </p>
      {slow && <p class="small center" role="status">Still loading. The connection may be slow. This page keeps trying.</p>}
      {stuck && <p class="row center"><button class="btn" onClick={() => location.reload()}>Reload the page</button></p>}
    </>
  );
}
