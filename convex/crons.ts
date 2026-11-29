import { cronJobs, makeFunctionReference } from "convex/server";

// Plans, entries and votes delete themselves 7 days after the plan was made.
const crons = cronJobs();
crons.hourly("delete expired plans", { minuteUTC: 7 }, makeFunctionReference<"mutation">("plans:purgeExpired"));
// The group-chat agent: held messages after quiet hours, batched updates, vote closing. Does nothing unless the relay is configured.
// Hourly as a safety net: with a relay on, ticks queue themselves every minute while there's work (live review L6).
crons.hourly("group-chat agent tick", { minuteUTC: 37 }, makeFunctionReference<"action">("agent:tickAndSend"));
export default crons;
