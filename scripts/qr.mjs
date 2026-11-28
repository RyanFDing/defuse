// Writes launch/deck/img/qr-live.svg and qr-sim.svg for the deck. Usage: node scripts/qr.mjs
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const qrcode = createRequire(import.meta.url)("qrcode-generator");
for (const [name, url] of [["qr-live", "https://www.rding.dev/defuse/"], ["qr-sim", "https://www.rding.dev/defuse/#/sim"]]) {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  writeFileSync(new URL(`../launch/deck/img/${name}.svg`, import.meta.url), qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true }));
}
