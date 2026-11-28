import { cronJobs, makeFunctionReference } from "convex/server";

// Plans, entries and votes delete themselves 7 days after the plan was made.
const crons = cronJobs();
crons.hourly("delete expired plans", { minuteUTC: 7 }, makeFunctionReference<"mutation">("plans:purgeExpired"));
// The group-chat agent: held messages after quiet hours, batched updates, vote closing. Does nothing unless the relay is configured.
crons.interval("group-chat agent tick", { minutes: 1 }, makeFunctionReference<"action">("agent:tickAndSend"));
export default crons;
