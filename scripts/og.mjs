// Renders the chat link preview image (web/public/og.png, 1200x630). Usage: node scripts/og.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const html = `<!doctype html><html><body style="margin:0;width:1200px;height:630px;background:#f7f5f0;font-family:-apple-system,system-ui,'Segoe UI',Roboto,sans-serif;color:#1d1f23;display:flex;flex-direction:column;justify-content:space-between;padding:72px 88px;box-sizing:border-box">
<div style="font-size:44px;font-weight:800;letter-spacing:-0.02em">defuse<span style="color:#2f6f5e">.</span></div>
<div>
  <div style="font-size:66px;font-weight:700;line-height:1.08;letter-spacing:-0.03em;max-width:960px">Plan the meetup.<br>Keep the awkward part out of the chat.</div>
  <div style="font-size:32px;line-height:1.4;color:#4a4f57;margin-top:28px;max-width:940px">Add your free times and anything to plan around. The group only sees places that work for everyone.</div>
</div>
<div style="display:flex;gap:14px">${["Free", "No account", "Gone after 7 days"].map((t) => `<span style="font-size:26px;font-weight:600;padding:10px 22px;border-radius:999px;background:#e6efe9;color:#2f6f5e">${t}</span>`).join("")}</div>
</body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await p.setContent(html);
await p.screenshot({ path: new URL("../web/public/og.png", import.meta.url).pathname });
await b.close();
