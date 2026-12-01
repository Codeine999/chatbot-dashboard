import { useInfiniteQuery } from "@tanstack/react-query";
import { decisionLogReportApi } from "../services/decisionLogReport.service";
import type {
  DecisionLogChannelFilter,
  DecisionLogFallbackFilter,
} from "../types/decisionLogReport.type";

export const DECISION_LOG_REPORT_QUERY_KEY = [
  "report",
  "analytics",
  "decision-logs",
] as const;

export const useDecisionLogReport = (
  channel: DecisionLogChannelFilter,
  fallback: DecisionLogFallbackFilter,
  enabled = true
) =>
  useInfiniteQuery({
    queryKey: [...DECISION_LOG_REPORT_QUERY_KEY, channel, fallback],
    queryFn: ({ pageParam }) =>
      decisionLogReportApi.get({ channel, fallback, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
    staleTime: 30_000,
  });
