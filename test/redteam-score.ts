// Scores one red-team JSON file and prints misses and false alarms.
// Run: npx vite-node test/redteam-score.ts test/redteam-heldout4.json
import { heldout, score } from "./redteam-report";
const r = score(heldout(process.argv[2]).leaky, heldout(process.argv[2]).clean);
console.log(`caught ${r.caught}/${r.leaky} (${Math.round((100 * r.caught) / r.leaky)}%), false alarms ${r.falseAlarms.length}/${r.clean}`);
if (process.argv[3] !== "-q") { console.log("MISSED:\n" + r.missed.join("\n")); console.log("FALSE ALARMS:\n" + r.falseAlarms.join("\n")); }
