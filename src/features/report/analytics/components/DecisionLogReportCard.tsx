import { Fragment, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  Loader2,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { SegmentedTabs, type SegmentedTabOption } from "@/components/motion";
import { getIntlLocale } from "@/i18n/format";
import { getApiErrorMessage } from "@/api/api";
import { cn } from "@/lib/utils";
import { useDecisionLogReport } from "../hooks/useDecisionLogReport";
import type {
  DecisionLogChannelFilter,
  DecisionLogCounts,
  DecisionLogFallbackFilter,
  DecisionLogReportItem,
} from "../types/decisionLogReport.type";

/** ชื่อช่องทางใช้ key เดิมของหน้านี้ (APPLICATION = API / Web Widget) */
const CHANNEL_STYLE: Record<string, { dot: string; key: string }> = {
  LINE: { dot: "bg-[#16a34a]", key: "line" },
  FACEBOOK: { dot: "bg-[#2563eb]", key: "facebook" },
  APPLICATION: { dot: "bg-[#8b5cf6]", key: "api" },
};

const COUNT_KEYS: ReadonlyArray<keyof DecisionLogCounts> = [
  "total",
  "general",
  "knowledge",
  "microKnowledge",
  "mixedKnowledge",
  "fallback",
];

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat(getIntlLocale(), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

const formatNumber = (value: number | null, digits = 2) =>
  value === null ? "—" : value.toFixed(digits);

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
      {label}
    </dt>
    <dd className="mt-1 whitespace-pre-wrap break-words text-[13px] text-foreground">
      {children}
    </dd>
  </div>
);

/** ค่าเป็นชุด `ชื่อ: ค่า` คั่นด้วย · ข้ามค่าที่ว่าง */
const Pairs = ({ pairs }: { pairs: Array<[string, ReactNode | null]> }) => {
  const shown = pairs.filter(([, value]) => value !== null && value !== "");
  if (shown.length === 0) return <>—</>;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {shown.map(([name, value]) => (
        <span key={name}>
          <span className="text-muted-foreground">{name}</span>{" "}
          <span className="font-mono text-[12px]">{value}</span>
        </span>
      ))}
    </span>
  );
};

const StatusBadge = ({ item }: { item: DecisionLogReportItem }) => {
  const { t } = useTranslation("report");
  if (item.status === "ERROR")
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-red-600 dark:text-red-400">
        <XCircle className="size-3.5" />
        {t("analytics.chat.recent.statusFailed")}
      </span>
    );
  if (item.isFallback)
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-[#c2410c] dark:text-orange-400">
        <AlertTriangle className="size-3.5" />
        {t("analytics.chat.decisions.statusFallback")}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-[#15803d] dark:text-green-400">
      <CheckCircle2 className="size-3.5" />
      {t("analytics.chat.recent.statusSuccess")}
    </span>
  );
};

const DecisionDetails = ({ item }: { item: DecisionLogReportItem }) => {
  const { t } = useTranslation("report");
  const d = (key: string) => t(`analytics.chat.decisions.detail.${key}`);
  const { route, retrieval } = item;

  return (
    <dl className="grid gap-x-8 gap-y-4 bg-muted/40 px-4 py-4 sm:grid-cols-2">
      <Detail label={d("question")}>{item.question ?? d("notStored")}</Detail>
      <Detail label={d("answer")}>
        {item.answer || d("noReply")}
      </Detail>
      <Detail label={d("route")}>
        <Pairs
          pairs={[
            ["action", route.action],
            ["intent", route.intent],
            ["source", route.source],
            ["confidence", route.confidence === null ? null : formatNumber(route.confidence)],
          ]}
        />
        {route.reason && (
          <span className="mt-1 block text-muted-foreground">{route.reason}</span>
        )}
      </Detail>
      <Detail label={d("retrieval")}>
        <Pairs
          pairs={[
            ["route", retrieval.route],
            ["match", retrieval.matchType],
            ["cosine", retrieval.topVectorSimilarity === null ? null : formatNumber(retrieval.topVectorSimilarity, 3)],
            ["bm25", retrieval.topLexicalScore === null ? null : formatNumber(retrieval.topLexicalScore)],
            ["candidates", retrieval.candidateCount ? String(retrieval.candidateCount) : null],
            ["fallback", retrieval.fallbackReason],
          ]}
        />
        {retrieval.query && retrieval.query !== item.question && (
          <span className="mt-1 block text-muted-foreground">
            {d("searchedFor")} “{retrieval.query}”
          </span>
        )}
      </Detail>
      <Detail label={d("answerMode")}>
        <Pairs
          pairs={[
            ["mode", item.answerMode],
            ["type", item.answerType],
            ["source", item.responseSource],
            ["handoff", item.handoffRequested ? "yes" : null],
          ]}
        />
      </Detail>
      <Detail label={d("fallbackReason")}>{item.fallbackReason ?? "—"}</Detail>
      <Detail label={d("latency")}>
        {item.latencyMs === null
          ? "—"
          : t("analytics.chat.decisions.detail.latencyValue", {
              seconds: (item.latencyMs / 1000).toFixed(2),
            })}
      </Detail>
    </dl>
  );
};

/** บันทึกการตัดสินใจของบอตจาก decision log (role dev เท่านั้น) */
export const DecisionLogReportCard = () => {
  const { t } = useTranslation("report");
  const [channel, setChannel] = useState<DecisionLogChannelFilter>("all");
  const [fallback, setFallback] = useState<DecisionLogFallbackFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const report = useDecisionLogReport(channel, fallback);

  const pages = report.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const counts = pages[0]?.counts;

  const channelOptions: ReadonlyArray<SegmentedTabOption<DecisionLogChannelFilter>> = [
    { value: "all", label: t("analytics.chat.recent.filterAll") },
    { value: "LINE", label: t("analytics.chat.recent.filterLine") },
    { value: "FACEBOOK", label: t("analytics.chat.recent.filterFacebook") },
    { value: "APPLICATION", label: t("analytics.chat.recent.filterApi") },
  ];
  const fallbackOptions: ReadonlyArray<SegmentedTabOption<DecisionLogFallbackFilter>> = [
    { value: "all", label: t("analytics.chat.decisions.filterAllTurns") },
    { value: "fallback", label: t("analytics.chat.decisions.filterFallback") },
  ];

  const columns = [
    t("analytics.chat.recent.colTime"),
    t("analytics.chat.recent.colChannel"),
    t("analytics.chat.decisions.colQuestion"),
    t("analytics.chat.recent.colType"),
    t("analytics.chat.decisions.colMode"),
  ];

  return (
    <Card variant="flat" className="flex flex-col">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle className="text-lg font-semibold text-foreground">
              {t("analytics.chat.decisions.title")}
            </CardTitle>
            <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-mini ring-1 ring-inset ring-black/[0.04] dark:ring-white/[0.06]">
              {t("analytics.chat.decisions.devBadge")}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {t("analytics.chat.decisions.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            options={fallbackOptions}
            value={fallback}
            onChange={(value) => {
              setFallback(value);
              setOpenId(null);
            }}
            ariaLabel={t("analytics.chat.decisions.filterFallbackLabel")}
          />
          <SegmentedTabs
            options={channelOptions}
            value={channel}
            onChange={(value) => {
              setChannel(value);
              setOpenId(null);
            }}
            ariaLabel={t("analytics.chat.recent.colChannel")}
          />
        </div>
      </div>

      {/* ตัวเลขอย่างเดียว นับตามช่องทางที่เลือก (ไม่ขึ้นกับตัวกรอง fallback) */}
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y py-4 sm:grid-cols-3 lg:grid-cols-6">
        {COUNT_KEYS.map((key) => (
          <div key={key} className="min-w-0">
            <dt className="truncate text-[12px] text-muted-foreground">
              {t(`analytics.chat.decisions.counts.${key}`)}
            </dt>
            <dd
              className={cn(
                "mt-1 text-[22px] font-semibold leading-none tabular-nums",
                key === "fallback" && counts?.fallback
                  ? "text-[#c2410c] dark:text-orange-400"
                  : "text-foreground"
              )}
            >
              {counts ? counts[key].toLocaleString() : "—"}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-2">
        {report.isLoading ? (
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            {t("analytics.chat.decisions.loading")}
          </p>
        ) : report.isError ? (
          <p role="alert" className="py-8 text-center text-sm text-red-600 dark:text-red-400">
            {getApiErrorMessage(report.error, t("analytics.chat.decisions.error"))}
          </p>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t("analytics.chat.decisions.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b text-xs font-medium text-muted-foreground">
                  {columns.map((label) => (
                    <th key={label} className="py-2.5 pr-4 font-medium">
                      {label}
                    </th>
                  ))}
                  <th className="py-2.5 text-right font-medium">
                    {t("analytics.chat.recent.colStatus")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const open = openId === item.id;
                  const style = CHANNEL_STYLE[item.channel];
                  return (
                    <Fragment key={item.id}>
                      <tr
                        onClick={() => setOpenId(open ? null : item.id)}
                        className={cn(
                          "cursor-pointer border-b border-black/5 transition-colors duration-200 hover:bg-accent/40 dark:border-white/5",
                          open && "bg-accent/40"
                        )}
                      >
                        <td className="whitespace-nowrap py-3.5 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                          {formatTime(item.createdAt)}
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4 text-[13px] text-normal">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={cn(
                                "size-2 rounded-full",
                                style?.dot ?? "bg-muted-foreground"
                              )}
                            />
                            {style
                              ? t(`analytics.chat.channels.items.${style.key}`)
                              : item.channel}
                          </span>
                        </td>
                        <td className="max-w-[320px] py-3.5 pr-4 text-[13px] text-foreground">
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={(event) => {
                              event.stopPropagation();
                              setOpenId(open ? null : item.id);
                            }}
                            className="flex w-full min-w-0 items-center gap-1.5 text-left"
                          >
                            <ChevronDown
                              className={cn(
                                "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
                                open && "rotate-180"
                              )}
                            />
                            <span className="truncate">
                              {item.question ?? (
                                <span className="text-muted-foreground">
                                  {t(`analytics.chat.decisions.messageType.${item.messageType}`, {
                                    defaultValue: item.messageType,
                                  })}
                                </span>
                              )}
                            </span>
                          </button>
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4 text-[13px] text-normal">
                          <span className="inline-flex items-center gap-1.5">
                            <Bot className="size-3.5 text-[#5048e4] dark:text-[#a5b4fc]" />
                            {item.answerType}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4 font-mono text-[12px] text-normal">
                          {item.answerMode ?? "—"}
                        </td>
                        <td className="whitespace-nowrap py-3.5 text-right">
                          <StatusBadge item={item} />
                          {item.isFallback && item.fallbackReason && (
                            <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                              {item.fallbackReason}
                            </span>
                          )}
                        </td>
                      </tr>
                      {open && (
                        <tr className="border-b border-black/5 dark:border-white/5">
                          <td colSpan={6} className="p-0">
                            <DecisionDetails item={item} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {report.hasNextPage && (
          <div className="mt-4 flex justify-center">
            <Button
              variant="pill"
              onClick={() => void report.fetchNextPage()}
              disabled={report.isFetchingNextPage}
              className="h-9 gap-1.5 rounded-full px-4 text-[13px] font-medium"
            >
              {report.isFetchingNextPage && <Loader2 className="size-4 animate-spin" />}
              {t("analytics.chat.decisions.loadMore")}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
};
