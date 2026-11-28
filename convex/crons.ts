import { cronJobs, makeFunctionReference } from "convex/server";

// Plans, entries and votes delete themselves 7 days after the plan was made.
const crons = cronJobs();
crons.hourly("delete expired plans", { minuteUTC: 7 }, makeFunctionReference<"mutation">("plans:purgeExpired"));
export default crons;
