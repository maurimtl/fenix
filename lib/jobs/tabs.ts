export const JOB_TABS = ["overview", "warm-route", "application", "posting"] as const;
export type JobTab = (typeof JOB_TABS)[number];

export const JOB_TAB_LABEL: Record<JobTab, string> = { overview: "Overview", "warm-route": "Warm route", application: "Application", posting: "Posting" };

/** The tabs a job page offers: Warm route once a check ran, Application only with answers, Posting only when one is saved. */
export function jobTabs(has: { outreach: boolean; answers: boolean; posting: boolean }): JobTab[] {
  return JOB_TABS.filter((t) => t === "overview" || (t === "warm-route" ? has.outreach : t === "application" ? has.answers : has.posting));
}

/** The tab named in the address, or Overview when it is missing, unknown or not offered for this job. */
export function pickTab(raw: string | string[] | undefined, offered: JobTab[]): JobTab {
  const name = Array.isArray(raw) ? raw[0] : raw;
  return offered.find((t) => t === name) ?? "overview";
}
