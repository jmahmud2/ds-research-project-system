/** Topic groupQuota cannot exceed the professor's remaining term allocation. */
export const TOPIC_QUOTA_HELP =
  "Maximum number of groups you will take under this topic";

export type QuotaBudget = {
  allocated: number;
  used: number;
  remaining: number;
  maxForProject: number;
  topicCount?: number;
  yearLabel?: string;
  status?: "active" | "inactive";
};

export function quotaHint(budget: QuotaBudget | null, audience: "self" | "staff" = "staff") {
  if (!budget) return "";
  const who = audience === "self" ? "You" : "This professor";
  const whose = audience === "self" ? "your" : "this professor's";
  if (budget.maxForProject <= 0) {
    return `No remaining group quota. Allocated ${budget.allocated}, already assigned ${budget.used} across ${whose} topics.`;
  }
  return `${who} may supervise ${budget.allocated} group${budget.allocated === 1 ? "" : "s"} this term. ${budget.used} already assigned across topics. This topic can take at most ${budget.maxForProject}.`;
}

export function defaultTopicQuota(budget: QuotaBudget | null, fallback = 1) {
  if (!budget) return fallback;
  if (budget.maxForProject <= 0) return 1;
  return Math.min(fallback, budget.maxForProject);
}
