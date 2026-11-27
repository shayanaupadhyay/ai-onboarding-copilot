export type SyntheticEventName = "signed_up" | "create_workspace" | "invite_team" | "connect_data" | "complete_first_task";
export type SyntheticUser = { userId: string; organizationId: string; role: string; acquisitionChannel: string; plan: string; industry: string; events: Partial<Record<SyntheticEventName, string>> };
export type SyntheticFunnel = { event: SyntheticEventName; users: number; rate: number; dropOff: number }[];
export type SyntheticAnalytics = { users: number; organizations: number; funnel: SyntheticFunnel; timeToFirstTaskHours: { count: number; average: number | null; median: number | null }; cohorts: { name: string; users: number; firstTaskRate: number; funnel: SyntheticFunnel; timeToFirstTaskHours: { count: number; average: number | null; median: number | null } }[]; limitations: string[] };

const funnelEvents: SyntheticEventName[] = ["signed_up", "create_workspace", "invite_team", "connect_data", "complete_first_task"];

function validDate(value: string | undefined) { if (!value) return null; const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date; }
function uniqueUsers(users: SyntheticUser[]) { return [...new Map(users.map((user) => [user.userId, user])).values()]; }

export function calculateSyntheticAnalytics(input: SyntheticUser[]): SyntheticAnalytics {
  const users = uniqueUsers(input);
  const signedUp = users.filter((user) => validDate(user.events.signed_up));
  const funnel = funnelEvents.map((event, index) => {
    const count = signedUp.filter((user) => validDate(user.events[event])).length;
    const previous = index === 0 ? signedUp.length : funnelEvents.slice(0, index).reduce((min, prior) => Math.min(min, signedUp.filter((user) => validDate(user.events[prior])).length), signedUp.length);
    return { event, users: count, rate: signedUp.length ? Math.round((count / signedUp.length) * 100) : 0, dropOff: Math.max(previous - count, 0) };
  });
  const durations = signedUp.flatMap((user) => { const start = validDate(user.events.signed_up); const end = validDate(user.events.complete_first_task); return start && end && end >= start ? [(end.getTime() - start.getTime()) / 3600000] : []; }).sort((a, b) => a - b);
  const median = durations.length ? durations[Math.floor((durations.length - 1) / 2)] : null;
  const cohortNames = [...new Set(users.map((user) => user.acquisitionChannel).filter(Boolean))].sort();
  const cohorts = cohortNames.map((name) => { const cohort = users.filter((user) => user.acquisitionChannel === name); const completed = cohort.filter((user) => validDate(user.events.complete_first_task)).length; return { name, users: cohort.length, firstTaskRate: cohort.length ? Math.round((completed / cohort.length) * 100) : 0, funnel: [], timeToFirstTaskHours: { count: completed, average: null, median: null } }; });
  return { users: users.length, organizations: new Set(users.map((user) => user.organizationId)).size, funnel, timeToFirstTaskHours: { count: durations.length, average: durations.length ? Math.round((durations.reduce((sum, value) => sum + value, 0) / durations.length) * 100) / 100 : null, median: median === null ? null : Math.round(median * 100) / 100 }, cohorts, limitations: ["Events are synthetic and may be out of sequence.", "Funnel rates use unique synthetic users with a valid signup event as the denominator.", "These metrics do not represent authenticated workspace activation."] };
}

// Derived from the supplied ZIP: raw records stay out of the browser bundle.
const summary = (name: string, users: number, counts: number[], average: number, median: number) => { const funnel = counts.map((count, index) => ({ event: funnelEvents[index], users: count, rate: Math.round((count / users) * 100), dropOff: index ? Math.max(counts[index - 1] - count, 0) : 0 })); return { name, users, firstTaskRate: funnel[4].rate, funnel, timeToFirstTaskHours: { count: counts[4], average, median } }; };
export const syntheticAnalytics: SyntheticAnalytics = { users: 1000, organizations: 50, funnel: summary("all", 1000, [1000, 1000, 835, 644, 449], 24.97, 24).funnel, timeToFirstTaskHours: { count: 449, average: 24.97, median: 24 }, cohorts: [summary("direct", 253, [253, 253, 210, 163, 114], 26.7, 28), summary("organic", 239, [239, 239, 193, 146, 106], 23.85, 24), summary("paid", 264, [264, 264, 230, 175, 131], 24.12, 24), summary("referral", 244, [244, 244, 202, 160, 98], 25.31, 24)], limitations: ["Events are synthetic and may be out of sequence.", "Funnel rates use unique synthetic users with a valid signup event as the denominator.", "These metrics do not represent authenticated workspace activation."] };
export function getSyntheticCohort(name: string) { return name === "all" ? { name: "all", users: syntheticAnalytics.users, funnel: syntheticAnalytics.funnel, timeToFirstTaskHours: syntheticAnalytics.timeToFirstTaskHours } : syntheticAnalytics.cohorts.find((cohort) => cohort.name === name) ?? null; }
