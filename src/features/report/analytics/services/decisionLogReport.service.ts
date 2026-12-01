import { api } from "@/api/api";
import type {
  DecisionLogChannelFilter,
  DecisionLogFallbackFilter,
  DecisionLogReport,
} from "../types/decisionLogReport.type";

export const DECISION_LOG_REPORT_ENDPOINT = "/admin/decision-logs/report";

export type DecisionLogReportParams = {
  channel: DecisionLogChannelFilter;
  fallback: DecisionLogFallbackFilter;
  cursor?: string;
  limit?: number;
};

/** role dev เท่านั้น (role อื่น backend ตอบ 403) */
export const decisionLogReportApi = {
  get: async ({
    channel,
    fallback,
    cursor,
    limit = 20,
  }: DecisionLogReportParams): Promise<DecisionLogReport> => {
    const response = await api.get<DecisionLogReport>(
      DECISION_LOG_REPORT_ENDPOINT,
      {
        params: {
          limit,
          ...(channel === "all" ? {} : { channel }),
          ...(fallback === "fallback" ? { isFallback: true } : {}),
          ...(cursor ? { cursor } : {}),
        },
      }
    );
    return response.data;
  },
};
