import { Users, User, MessageSquare, Gauge } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AnimatedNumber, StaggerGroup, StaggerItem } from "@/components/motion";
import { cn } from "@/lib/utils";
import {
  useLineOaFollowers,
  useLineOaMessageUsage,
} from "../hooks/useLineOaDashboard";
import { Sparkline } from "./Sparkline";
import {
  LineIcon,
  MessengerIcon,
} from "@/features/LineChat/components/ChannelIcons";

/** ยอดแยกช่องทาง — null = ยังไม่มีข้อมูลจากช่องทางนั้น */
type ChannelSplit = { line: number | null; facebook: number | null };

const sumChannels = ({ line, facebook }: ChannelSplit) =>
  line === null && facebook === null ? null : (line ?? 0) + (facebook ?? 0);

const ChannelValue = ({ value }: { value: number | null }) => (
  <span className="font-semibold tabular-nums text-foreground">
    {value === null ? "—" : value.toLocaleString()}
  </span>
);

const ChannelBreakdown = ({ split }: { split: ChannelSplit }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 pt-2.5 text-[13px]">
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <LineIcon className="size-3.5" />
      <span className="text-muted-foreground">LINE</span>
      <ChannelValue value={split.line} />
    </span>
    <span aria-hidden className="h-3 w-px bg-border" />
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <MessengerIcon className="size-3.5" />
      <span className="text-muted-foreground">Facebook</span>
      <ChannelValue value={split.facebook} />
    </span>
  </div>
);

const OverviewCard = () => {
  const { t } = useTranslation("home");
  const followers = useLineOaFollowers();
  const messageUsage = useLineOaMessageUsage();

  const followerDelta = followers.data?.changePercent ?? null;
  const lineStats = followers.data?.line?.[0];
  // ยังไม่ได้เชื่อมเพจ = ไม่มีรายการ การ์ดจะแสดง "—"
  const facebookStats = followers.data?.facebook?.[0];

  const cards = [
    {
      id: "followers",
      flat: false,
      // เส้นตกแต่งเท่านั้น ไม่ใช่ข้อมูลจริง
      points: [26, 22, 24, 17, 21, 12, 15, 8, 11, 3],
      iconColor: "text-[#8b5cf6]",
      title: t("overview.followers"),
      icon: Users,
      loading: followers.isLoading,
      channels: {
        line: lineStats?.followers ?? null,
        facebook: facebookStats?.followers ?? null,
      } as ChannelSplit,
      description:
        followerDelta === null ? (
          t("overview.followersNoHistory")
        ) : (
          <>
            <span
              className={
                followerDelta >= 0
                  ? "font-semibold text-green-700 dark:text-green-400"
                  : "font-semibold text-red-600 dark:text-red-400"
              }
            >
              {followerDelta >= 0 ? "+" : ""}
              {followerDelta}%
            </span>{" "}
            {t("overview.followersDelta")}
          </>
        ),
    },
    {
      id: "messages-sent",
      flat: false,
      // เส้นตกแต่งเท่านั้น ไม่ใช่ข้อมูลจริง
      points: [28, 24, 26, 18, 12, 16, 14, 6, 14, 9],
      iconColor: "text-[#2563eb]",
      title: t("overview.messagesSent"),
      icon: MessageSquare,
      loading: followers.isLoading,
      // ข้อความทั้งหมดในเดือนนี้ จากประวัติแชตของระบบเรา
      channels: {
        line: lineStats?.messages.thisMonth.total ?? null,
        facebook: facebookStats?.messages.thisMonth.total ?? null,
      } as ChannelSplit,
      description: lineStats
        ? t("overview.messagesPeriod", { period: lineStats.messages.month })
        : "",
    },
    {
      id: "quota-used",
      flat: false,
      // เส้นตกแต่งเท่านั้น ไม่ใช่ข้อมูลจริง
      points: [28, 26, 27, 22, 23, 16, 10, 13, 7, 5],
      iconColor: "text-[#ea580c]",
      title: t("overview.quotaUsed"),
      icon: Gauge,
      loading: messageUsage.isLoading,
      // Facebook ไม่มีโควตาข้อความ แสดง "—"
      channels: {
        line: messageUsage.data?.quotaUsed ?? null,
        facebook: null,
      } as ChannelSplit,
      description: t("overview.thisMonth"),
    },
    {
      id: "active-now",
      points: [] as number[],
      flat: true,
      iconColor: "text-[#16a34a]",
      title: t("overview.activeNow"),
      icon: User,
      loading: false,
      channels: { line: 0, facebook: 0 } as ChannelSplit,
      description: (
        <>
          <span className="mr-1 font-semibold text-normal">0%</span>
          {t("overview.fromLastMonth")}
        </>
      ),
    },
  ];

  return (
    <StaggerGroup
      stagger={0.08}
      delayChildren={0.08}
      className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-y-7"
    >
      {cards.map((item, index) => {
        const Icon = item.icon;
        const total = sumChannels(item.channels);
        const empty = item.loading || total === null;

        return (
          <StaggerItem
            key={item.id}
            y={14}
            className={cn(
              "group flex flex-col gap-2.5 py-0.5",
              // เส้นคั่นแนวตั้งระหว่างช่อง ช่องแรกชิดซ้าย ช่องสุดท้ายชิดขวา
              index === 0 ? "pr-7" : "border-l px-7",
              index === cards.length - 1 && "pr-0"
            )}
          >
            <span className="flex items-center gap-2 text-[15px] text-normal">
              <Icon
                className={cn(
                  "size-4 shrink-0 transition-transform duration-300 ease-out group-hover:scale-110",
                  item.iconColor
                )}
                strokeWidth={1.7}
              />
              <span className="truncate">{item.title}</span>
            </span>

            <div className="flex items-end justify-between gap-4">
              <span
                className={cn(
                  "text-[28px] font-semibold leading-none tracking-[-0.025em] tabular-nums transition-colors duration-300",
                  empty ? "text-[#b5b0aa]" : "text-foreground"
                )}
              >
                {empty ? (
                  "—"
                ) : (
                  <AnimatedNumber value={total as number} />
                )}
              </span>
              <Sparkline
                live
                flat={item.flat}
                points={item.points}
                delay={0.18 + index * 0.08}
                className={cn(
                  "pointer-events-none h-7 w-[88px] shrink-0 transition-opacity duration-300 group-hover:opacity-100",
                  item.iconColor
                )}
              />
            </div>

            <ChannelBreakdown split={item.channels} />

            <span className="text-[13px] text-muted-foreground">
              {item.description}
            </span>
          </StaggerItem>
        );
      })}
    </StaggerGroup>
  );
};

export default OverviewCard;
