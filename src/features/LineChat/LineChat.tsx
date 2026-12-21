import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { getIntlLocale } from "@/i18n/format";
import { useEffect, useMemo, useRef, useState } from "react";
import { UserAvatar } from "@/features/user/components/UserVisuals";
import { useAuthUser } from "@/features/auth/store/auth.store";
import { useSearchParams } from "react-router-dom";
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  Ellipsis,
  ImageIcon,
  LayoutGrid,
  Smile,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { SearchIcon, SidebarToggleIcon } from "@/components/navbar/icons";
import { BotModeSelect } from "./components/BotModeSelect";
import { CustomerPanel } from "./components/CustomerPanel";
import { RoomPresenceBar, RowPresence, RowViewers } from "@/features/presence/components/PresenceIndicators";
import { usePresenceDraft, usePresenceSession, useRoomPresence } from "@/features/presence/hooks/usePresence";
import { toPresenceChannel } from "@/features/presence/services/presence.client";
import {
  ApplicationIcon,
  LineIcon,
  LineSquareIcon,
  MessengerIcon,
  TikTokIcon,
  TikTokSoonIcon,
} from "./components/ChannelIcons";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  useConversationMessages,
  useConversationCounts,
  useConversations,
  useImageMediaRefresh,
  useMarkLineConversationRead,
  usePollConversationMessages,
  useSendChatImage,
  useSelectedConversation,
  useSendLineMessage,
} from "./hooks/useLineChat";
import type { InboxCountGroup, InboxQuickFilter } from "./services/inboxConversations.service";
import { useFileDrop } from "./hooks/useFileDrop";
import { ImageAttachment } from "./components/ImageAttachment";
import { FileMessage } from "./components/FileMessage";
import { CHAT_IMAGE_ACCEPT, validateChatImage } from "./utils/chatImage";
import {
  useMarkConversationNotificationsAsRead,
  useNotifications,
} from "@/features/notifications/hooks/useNotifications";
import type {
  ConversationPlatform,
  LineChatHistory,
  LineChatMessageType,
  LineChatSender,
  LineConversation,
} from "./types/lineChat.type";

const formatTime = (date?: string | null) => {
  if (!date) return "-";

  return new Intl.DateTimeFormat(getIntlLocale(), {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
};

/** เริ่มโหลดข้อความเก่าก่อนถึงบนสุดของรายการ เพื่อให้เลื่อนขึ้นไปแล้วไม่ต้องรอ */
const MESSAGE_PREFETCH_OFFSET_PX = 80;
/** เหลือระยะเท่านี้ก่อนท้ายรายการห้อง ให้โหลดหน้าถัดไป */
const CONVERSATION_PREFETCH_OFFSET_PX = 80;

const normalizeSender = (sender: LineChatSender) => sender.toUpperCase();
const normalizeType = (type: LineChatMessageType) => type.toUpperCase();

function getMessagePreview(message: string, type: LineChatMessageType) {
  const messageType = normalizeType(type);
  if (messageType === "IMAGE") return i18n.t("chat:line.preview.image");
  if (messageType === "STICKER") return i18n.t("chat:line.preview.sticker");
  if (messageType === "POSTBACK") return i18n.t("chat:line.preview.postback");
  if (messageType === "FILE") return i18n.t("chat:line.preview.file");
  return message || "-";
}

function Avatar({
  name,
  src,
  size = "md",
}: {
  name: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "header";
}) {
  const sizeClass = {
    xs: "size-7 text-xs",
    sm: "size-8 text-xs",
    header: "size-9 text-sm",
    md: "size-10 text-sm",
    lg: "size-11 text-sm",
  }[size];

  // ไม่มีรูป หรือรูปโหลดไม่ได้ (ลิงก์หมดอายุ) แสดงอักษรแรกของชื่อบนพื้นสีเหมือนหน้าผู้ใช้
  return <UserAvatar name={name} src={src ?? undefined} className={sizeClass} />;
}

const PLATFORM_ICONS: Record<ConversationPlatform, React.ElementType> = {
  line: LineIcon,
  messenger: MessengerIcon,
  tiktok: TikTokIcon,
  application: ApplicationIcon,
};

/** จุดช่องทางที่มุมล่างขวาของรูปโปรไฟล์ (วงกลม 14px ขอบขาว) */
function PlatformBadge({ platform = "line" }: { platform?: ConversationPlatform }) {
  const Icon = PLATFORM_ICONS[platform] ?? LineIcon;

  return (
    <span className="absolute -bottom-0.5 -right-0.5 flex size-3.5 items-center justify-center rounded-full bg-background ring-2 ring-background">
      <Icon className="size-3.5" />
    </span>
  );
}

const GeminiSparkle = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden>
    <path d="M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10z" fill="#4285f4" />
  </svg>
);

function MessageContent({
  message,
  imageLoading,
  onImageError,
}: {
  message: LineChatHistory;
  imageLoading?: boolean;
  onImageError?: () => void;
}) {
  const { t } = useTranslation("chat");
  const [previewOpen, setPreviewOpen] = useState(false);
  const type = normalizeType(message.messageType);
  // รูปที่แอดมินส่งไม่ใช่ "รูปจากลูกค้า"
  const imageAlt = t(
    message.sender.toUpperCase() === "USER" ? "line.message.imageAlt" : "line.message.imageAltSent"
  );

  if (type === "IMAGE") {
    return message.mediaUrl ? (
      <>
        {/* ห้ามแนบ Authorization: signed URL ลงลายเซ็นไว้แล้ว ใช้ <img src> ตรงๆ */}
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          aria-label={t("line.message.imageEnlarge")}
          className="block cursor-zoom-in rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img
            src={message.mediaUrl}
            alt={imageAlt}
            loading="lazy"
            onError={onImageError}
            className="max-h-72 rounded-xl object-cover"
          />
        </button>

        <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="flex max-h-[92vh] w-auto max-w-[92vw] items-center justify-center p-2 sm:max-w-[92vw]">
            <DialogTitle className="sr-only">{imageAlt}</DialogTitle>
            <DialogDescription className="sr-only">{t("line.message.imageEnlarge")}</DialogDescription>
            <img
              src={message.mediaUrl}
              alt={imageAlt}
              onError={onImageError}
              className="max-h-[calc(92vh-1rem)] max-w-full rounded-md object-contain"
            />
          </DialogContent>
        </Dialog>
      </>
    ) : (
      <div className="flex items-center gap-2 text-sm">
        <ImageIcon className="h-4 w-4" />
        {imageLoading ? t("line.message.imageLoading") : t("line.message.imageUnavailable")}
      </div>
    );
  }

  if (type === "FILE") {
    // ลิงก์ไฟล์หมดอายุใช้ทางรีเฟรชเดียวกับรูป
    return <FileMessage message={message} loading={imageLoading} onExpired={onImageError} />;
  }

  if (type === "STICKER" && message.mediaUrl) {
    // สติกเกอร์ Facebook: รูปจริงขนาดเล็ก ไม่ต้องกดขยาย (GIF เคลื่อนไหวได้เอง)
    return (
      <img
        src={message.mediaUrl}
        alt={t("line.message.stickerAlt")}
        loading="lazy"
        onError={onImageError}
        className="size-20 object-contain"
      />
    );
  }

  if (type === "STICKER" && !message.stickerId) {
    // สติกเกอร์ Facebook ที่ backend ยังดาวน์โหลดไม่เสร็จ หรือดาวน์โหลดไม่ได้
    return (
      <div className="flex items-center gap-2 text-sm">
        <Smile className="h-4 w-4" />
        {imageLoading ? t("line.message.stickerLoading") : t("line.message.stickerUnavailable")}
      </div>
    );
  }

  if (type === "STICKER") {
    return (
      <div className="flex items-center gap-2 text-sm">
        <Smile className="h-4 w-4" />
        {t("line.message.sticker", {
          packageId: message.stickerPackageId ?? "-",
          stickerId: message.stickerId ?? "-",
        })}
      </div>
    );
  }

  if (type === "POSTBACK") {
    return (
      <div className="rounded-xl bg-background/60 px-3 py-2 text-xs font-medium text-mini">
        {message.postbackData ?? t("line.message.postback")}
      </div>
    );
  }

  return <p className="whitespace-pre-wrap leading-relaxed text-inherit">{message.text ?? "-"}</p>;
}

type ChannelId = "all" | "line" | "messenger" | "tiktok";
type QuickFilterId = InboxQuickFilter;

const SEARCH_DEBOUNCE_MS = 300;

/** สถานะที่บอทส่งต่อมาให้แอดมินตอบเอง — ต้องมีคนลงมือ จึงต้องเด่นกว่าแชทอื่น */
const WAITING_ADMIN = "waiting_admin";
/** แอดมินปิดการสนทนาแล้ว (แชทจบ) AI ยังตอบตามปกติ ลูกค้าทักใหม่ backend เปลี่ยนกลับเป็น open */
const DONE = "done";

const QUICK_FILTERS: { id: QuickFilterId; labelKey: string; soon?: boolean }[] = [
  { id: "all", labelKey: "line.quickFilter.all" },
  { id: "unread", labelKey: "line.quickFilter.unread" },
  { id: "waiting", labelKey: "line.quickFilter.waiting" },
  // { id: "done", labelKey: "line.quickFilter.done" },
];

/** ชิปช่องทาง: ตัวที่เลือกพื้นดำ ช่องที่ยังไม่เปิดใช้เป็นไอคอนจาง ๆ */
function ChannelChips({
  value,
  counts,
  onChange,
}: {
  value: ChannelId;
  counts: Record<"all" | "line" | "messenger", number>;
  onChange: (id: ChannelId) => void;
}) {
  const { t } = useTranslation("chat");
  const pill = (id: "all" | "line" | "messenger") => {
    const isActive = id === value;

    return (
      <button
        key={id}
        type="button"
        role="radio"
        aria-checked={isActive}
        onClick={() => onChange(id)}
        className={`flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full pl-1 pr-2 text-xs font-medium transition-colors ${
          isActive ? "bg-primary text-primary-foreground" : "border bg-background text-foreground hover:bg-accent"
        }`}
      >
        {id === "all" ? (
          <span className="flex size-4 items-center justify-center rounded-full bg-white/20">
            <LayoutGrid className="size-[9px]" />
          </span>
        ) : id === "messenger" ? (
          <MessengerIcon className="size-4" />
        ) : (
          <LineSquareIcon className="size-4" />
        )}
        {t(`line.channel.${id}`)}
        <span className={isActive ? "text-primary-foreground/70" : "text-muted-foreground"}>{counts[id]}</span>
      </button>
    );
  };

  return (
    <div role="radiogroup" className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none]! [&::-webkit-scrollbar]:hidden!">
      {pill("all")}
      {pill("line")}
      {pill("messenger")}
      <span title={`${t("line.channel.tiktok")} · ${t("line.comingSoon")}`} className="ml-2.5 shrink-0">
        <TikTokSoonIcon className="size-5" />
      </span>
    </div>
  );
}

/** ตัวกรองด่วนแบบแท็บขีดเส้นใต้ ตัวที่เลือกขีดดำ */
function QuickFilterTabs({
  value,
  counts,
  onChange,
}: {
  value: QuickFilterId;
  /** จำนวนของช่องทางที่เลือกอยู่ ยังไม่มา = ไม่แสดงตัวเลข */
  counts: InboxCountGroup | undefined;
  onChange: (id: QuickFilterId) => void;
}) {
  const waitingCount = counts?.status?.waitingAdmin ?? 0;
  const unreadCount = counts?.unread ?? 0;
  const doneCount = counts?.status?.done ?? 0;
  const { t } = useTranslation("chat");

  return (
    <div role="tablist" className="flex gap-6 border-b px-5">
      {QUICK_FILTERS.map((item) => {
        const isActive = item.id === value;

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`-mb-px flex h-10 cursor-pointer items-center gap-2 border-b-2 text-[13px] transition-colors ${
              isActive
                ? "border-primary font-semibold text-primary"
                : "border-transparent font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(item.labelKey)}
            {/* จำนวนที่รอแอดมินโชว์เฉพาะเมื่อมี เพื่อให้เห็นภาระงานโดยไม่ต้องกดเข้าไป */}
            {item.id === "unread" && unreadCount > 0 && (
              <span className={isActive ? "text-primary/70" : "text-muted-foreground"}>{unreadCount}</span>
            )}
            {item.id === "done" && doneCount > 0 && (
              <span className={isActive ? "text-primary/70" : "text-muted-foreground"}>{doneCount}</span>
            )}
            {item.id === "waiting" && waitingCount > 0 && (
              <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-orange-600 px-1.5 text-[11px] font-semibold text-white">
                {waitingCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * ป้ายสถานะข้างชื่อในแถวรายการ
 * - waiting: รอแอดมินตอบ (ส้ม)
 * - done: ปิดแชทแล้ว (ฟ้า มินิมอล) แชทจบแล้ว แต่ AI ยังตอบถ้าลูกค้าทักมา
 * - new: ห้องใหม่ (ฟ้า) — ต้องมีข้อมูลจาก backend
 * - ai: ข้อความล่าสุดตอบโดย AI (ม่วง) — ต้องมีข้อมูลจาก backend
 */
type RowTag = "waiting" | "done" | "new" | "ai";

const ROW_TAG_STYLE: Record<RowTag, { label: string; className: string; dot: string }> = {
  waiting: {
    label: "line.status.waiting_admin_short",
    className: "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
    dot: "bg-orange-600",
  },
  done: {
    label: "line.status.done",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    dot: "bg-sky-500",
  },
  new: {
    label: "line.tag.new",
    className: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    dot: "bg-blue-600",
  },
  ai: {
    label: "line.tag.ai",
    className: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    dot: "bg-violet-600",
  },
};

function ConversationRowTag({ tag }: { tag: RowTag }) {
  const { t } = useTranslation("chat");
  const style = ROW_TAG_STYLE[tag];

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-[7px] py-px text-[11px] font-semibold ${style.className}`}
    >
      <span className={`size-[5px] rounded-full ${style.dot}`} />
      {t(style.label)}
    </span>
  );
}

/** ป้ายของแถวจากข้อมูลที่มีจริงตอนนี้ (จาก status: waiting / done) */
function rowTagOf(conversation: LineConversation): RowTag | null {
  if (conversation.status === WAITING_ADMIN) return "waiting";
  if (conversation.status === DONE) return "done";
  return null;
}

/** ป้ายสถานะ: waiting_admin สีส้ม, done (ปิดแชท) สีฟ้า พร้อมจุด สถานะอื่นเป็นป้ายเทากลาง ๆ */
function ConversationStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("chat");

  if (status === DONE) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
        <span className="size-1.5 rounded-full bg-sky-500" />
        {t("line.status.done")}
      </span>
    );
  }

  if (status !== WAITING_ADMIN) {
    return (
      <span className="shrink-0 whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-normal">
        {t(`line.status.${status}`, { defaultValue: status })}
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
      <span className="size-1.5 rounded-full bg-orange-600" />
      {t("line.status.waiting_admin")}
    </span>
  );
}

export const LineChat = () => {
  const { t } = useTranslation("chat");
  const [searchParams] = useSearchParams();
  // dev เข้ามาตรวจระบบ เปิดห้องดูได้ แต่ไม่ล้างตัวเลขข้อความใหม่และแจ้งเตือนแทนทีมที่ดูแลจริง
  const countsAsReader = useAuthUser()?.role !== "dev";
  const fromNotification = searchParams.get("conversationId");
  const [selectedId, setSelectedId] = useState(() => fromNotification ?? "");
  /** ข้อความร่างแยกตามห้อง สลับห้องแล้วของแต่ละห้องยังอยู่ และไม่ติดไปห้องอื่น */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  /** สถานะการส่งแยกตามห้อง: failed = ข้อความตัวอักษรส่งไม่สำเร็จ */
  const [sendStates, setSendStates] = useState<Record<string, "sending" | "failed" | undefined>>({});
  /** รูปที่เลือกไว้รอส่ง: clientRequestId ผูกกับรูปนี้ กดส่งซ้ำหลังล้มเหลวจึงไม่ส่งซ้ำ */
  const [attachment, setAttachment] = useState<{ file: File; clientRequestId: string } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  // ไม่มีปุ่มพับแถบรายการแล้ว (ตามดีไซน์ Inbox) แต่คงโครงสร้างโหมดพับไว้เผื่อกลับมาใช้
  const isInboxOpen = true;
  const [isInfoOpen, setIsInfoOpen] = useState(true);
  // จอแคบ (< xl) แสดงทีละฝั่ง: รายการแชท หรือห้องแชท เปิดห้องจากแจ้งเตือนให้เข้าห้องเลย
  const [isChatOpenOnMobile, setIsChatOpenOnMobile] = useState(() =>
    Boolean(searchParams.get("conversationId"))
  );
  const [search, setSearch] = useState("");
  const [channel, setChannel] = useState<ChannelId>("all");
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>("all");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isNewestFirst, setIsNewestFirst] = useState(true);
  const messageListRef = useRef<HTMLDivElement>(null);
  const preservingScrollRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  // backend กรองช่องทาง / แท็บ / คำค้น และเรียงให้ทั้งตาราง แล้วส่งมาทีละหน้า
  const conversationsQuery = useConversations({
    channel: channel === "tiktok" ? "all" : channel,
    filter: quickFilter,
    q: debouncedSearch,
    order: isNewestFirst ? "newest" : "oldest",
  });
  const conversations = conversationsQuery.data;
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, isPlaceholderData } =
    conversationsQuery;

  // โหลดหน้าถัดไปเมื่อผู้ใช้เลื่อนถึงท้ายรายการเอง เปิดหน้ามาจึงมีแค่หน้าแรก
  // โหลดพลาดไม่ลองซ้ำเอง ให้กดปุ่มแทน
  const loadMoreAtListEnd = (list: HTMLDivElement) => {
    if (!hasNextPage || isPlaceholderData || isFetchingNextPage || isFetchNextPageError) return;
    if (list.scrollHeight - list.scrollTop - list.clientHeight > CONVERSATION_PREFETCH_OFFSET_PX) return;
    void fetchNextPage();
  };

  const countsQuery = useConversationCounts();
  const counts = countsQuery.data;

  const notificationsQuery = useNotifications();
  const markConversationNotificationsAsRead =
    useMarkConversationNotificationsAsRead();

  const unreadNotificationConversationIds = useMemo(() => {
    const ids = new Set<string>();
    (notificationsQuery.data ?? []).forEach((notification) => {
      const conversationId = notification.metadata?.conversationId;
      if (!notification.isRead && conversationId) {
        ids.add(conversationId);
      }
    });
    return ids;
  }, [notificationsQuery.data]);

  const readNotificationConversationIds = useMemo(() => {
    const ids = new Set<string>();
    (notificationsQuery.data ?? []).forEach((notification) => {
      const conversationId = notification.metadata?.conversationId;
      if (notification.isRead && conversationId) {
        ids.add(conversationId);
      }
    });
    return ids;
  }, [notificationsQuery.data]);

  // ตัวเลขทั้งหมดมาจาก backend (นับทั้งตาราง); แท็บใช้ตัวเลขของช่องทางที่เลือกอยู่
  const channelCounts = {
    all: counts?.allChannels?.all ?? 0,
    line: counts?.lineChannels?.all ?? 0,
    messenger: counts?.facebookChannels?.all ?? 0,
  };
  const tabCounts =
    channel === "line"
      ? counts?.lineChannels
      : channel === "messenger"
        ? counts?.facebookChannels
        : counts?.allChannels;

  // จำ id จากแจ้งเตือน (?conversationId=) ล่าสุดไว้ เพื่อสลับห้องทันทีเมื่อกดแจ้งเตือนใหม่
  // แต่ไม่วนเปิดซ้ำหากห้องเดิมหายไปแล้ว (400/403/404)
  const lastNotificationIdRef = useRef<string | null>(fromNotification);

  useEffect(() => {
    if (!fromNotification) {
      lastNotificationIdRef.current = null;
      return;
    }
    if (fromNotification === lastNotificationIdRef.current) return;
    lastNotificationIdRef.current = fromNotification;
    setSelectedId(fromNotification);
    setIsChatOpenOnMobile(true);
  }, [fromNotification]);

  // ยังไม่มีห้องที่เลือก: เลือกห้องแรกของรายการจริง (ไม่ดึงจาก placeholder ของตัวกรองเก่า)
  useEffect(() => {
    if (selectedId || isPlaceholderData) return;
    if (conversations[0]) {
      setSelectedId(conversations[0].id);
    }
  }, [selectedId, isPlaceholderData, conversations]);

  const { conversation: selectedConversation, isMissing: isSelectedMissing } =
    useSelectedConversation(selectedId, conversations);

  // ห้องที่เปิดไม่มีแล้ว (เช่น id จากแจ้งเตือนผิด): กลับไปเลือกห้องแรกของรายการ
  // error อื่น (เน็ตหลุดชั่วคราว) ไม่ปิดห้อง รอ poll รอบถัดไป
  useEffect(() => {
    if (isSelectedMissing) setSelectedId("");
  }, [isSelectedMissing]);

  // Opening a conversation clears any unread notification tied to it.
  useEffect(() => {
    if (
      countsAsReader &&
      selectedConversation?.id &&
      unreadNotificationConversationIds.has(selectedConversation.id)
    ) {
      markConversationNotificationsAsRead.mutate(selectedConversation.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedConversation?.id]);

  const messagesQuery = useConversationMessages(selectedConversation?.id, selectedConversation?.platform);
  const sendMessageMutation = useSendLineMessage();
  const sendImageMutation = useSendChatImage();

  const openRoomId = selectedConversation?.id ?? "";
  const reply = drafts[openRoomId] ?? "";
  const setDraft = (roomId: string, value: string) => setDrafts((current) => ({ ...current, [roomId]: value }));
  const setSendState = (roomId: string, state: "sending" | "failed" | undefined) =>
    setSendStates((current) => ({ ...current, [roomId]: state }));
  // ไม่ใช้ isPending ของ mutation เพราะบอกได้แค่ครั้งล่าสุด ไม่บอกว่าเป็นของห้องไหน
  const isSending = sendStates[openRoomId] === "sending";

  // รูปที่เลือกไว้เป็นของห้องนี้เท่านั้น เปลี่ยนห้องแล้วต้องไม่ถูกส่งไปหาลูกค้าอีกคน
  useEffect(() => {
    setAttachment(null);
  }, [selectedConversation?.id]);

  const attachImage = (file: File | undefined) => {
    if (!file) return;
    const error = validateChatImage(file);
    if (error) {
      toast.error(t(error.key, error.values));
      return;
    }
    setAttachment({ file, clientRequestId: crypto.randomUUID() });
  };

  // แนบได้ทีละรูป ถ้าไม่มีรูปเลยส่งไฟล์แรกไปให้ attachImage แจ้งว่าชนิดไม่รองรับ
  const { isDragging, dropProps } = useFileDrop({
    disabled: !selectedConversation || isSending,
    onDrop: (files) => attachImage(files.find((file) => file.type.startsWith("image/")) ?? files[0]),
  });
  // presence: แสดงว่าใครกำลังเปิดห้อง/กำลังพิมพ์ (แสดงผลอย่างเดียว ไม่บล็อกการส่ง)
  usePresenceSession();
  const presenceChannel = toPresenceChannel(selectedConversation?.platform);
  useRoomPresence(presenceChannel, selectedConversation?.id);
  const presenceDraft = usePresenceDraft(presenceChannel, selectedConversation?.id);
  usePollConversationMessages(selectedConversation?.id, selectedConversation?.platform);
  useMarkLineConversationRead(
    selectedConversation?.id,
    selectedConversation?.unreadCount,
    messagesQuery.isSuccess,
    selectedConversation?.platform,
    countsAsReader
  );

  const messages = useMemo(() => {
    const pages = messagesQuery.data?.pages ?? [];
    return [...pages].reverse().flat();
  }, [messagesQuery.data]);

  const { isImageLoading, onImageError } = useImageMediaRefresh(
    messages,
    () => messagesQuery.refetch(),
    selectedConversation?.id
  );

  useEffect(() => {
    const container = messageListRef.current;
    if (!container || preservingScrollRef.current || messages.length === 0) return;
    container.scrollTop = container.scrollHeight;
  }, [selectedConversation?.id, messages.length, messagesQuery.isSuccess]);

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setIsChatOpenOnMobile(true);
  };

  const handleMessagesScroll = async () => {
    const container = messageListRef.current;
    if (
      !container ||
      container.scrollTop > MESSAGE_PREFETCH_OFFSET_PX ||
      !messagesQuery.hasNextPage ||
      messagesQuery.isFetchingNextPage
    ) {
      return;
    }

    preservingScrollRef.current = true;
    const previousHeight = container.scrollHeight;
    await messagesQuery.fetchNextPage();

    requestAnimationFrame(() => {
      if (messageListRef.current) {
        messageListRef.current.scrollTop =
          messageListRef.current.scrollHeight - previousHeight;
      }
      preservingScrollRef.current = false;
    });
  };

  const scrollToBottom = () =>
    requestAnimationFrame(() => {
      if (messageListRef.current) {
        messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      }
    });

  /** มีรูปส่งรูปก่อน แล้วค่อยส่งข้อความ (LINE/Messenger แสดงเป็นสองข้อความแยกกัน) */
  const sendReply = async () => {
    const text = reply.trim();
    if ((!text && !attachment) || !selectedConversation || isSending) return;

    // จำห้องปลายทางก่อน await ตัวแรก หลังจากนี้ใช้ target เท่านั้น เพราะห้องที่เปิดอยู่อาจเปลี่ยนแล้ว
    const target = { conversationId: selectedConversation.id, platform: selectedConversation.platform };
    const image = attachment;

    presenceDraft.stop();
    setSendState(target.conversationId, "sending");

    if (image) {
      try {
        await sendImageMutation.mutateAsync({ target, ...image });
      } catch {
        // แจ้งผ่าน toast แล้ว ไม่ส่งข้อความต่อ ข้อความร่างของห้องยังอยู่ให้กดส่งใหม่
        setSendState(target.conversationId, undefined);
        return;
      }
      // ล้างเฉพาะรูปที่เพิ่งส่ง ไม่แตะรูปที่แนบใหม่ในห้องอื่น
      setAttachment((current) => (current?.clientRequestId === image.clientRequestId ? null : current));
      scrollToBottom();
    }
    if (text) {
      try {
        await sendMessageMutation.mutateAsync({ target, text });
      } catch {
        setSendState(target.conversationId, "failed");
        return;
      }
      setDraft(target.conversationId, "");
      scrollToBottom();
    }
    setSendState(target.conversationId, undefined);
  };

  const handleReplyKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendReply();
    }
  };

  const showInfoPanel = isInfoOpen && !!selectedConversation;

  const selectedName = selectedConversation?.lineMember?.displayName ?? t("line.defaultUser");

  const conversationHeader = (
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      {selectedConversation ? (
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("line.back")}
            className="size-8 shrink-0 cursor-pointer rounded-full xl:hidden"
            onClick={() => setIsChatOpenOnMobile(false)}
          >
            <ChevronLeft className="size-5" />
          </Button>
          <Avatar name={selectedName} src={selectedConversation.lineMember?.pictureUrl} size="header" />
          <div className="flex min-w-0 flex-col leading-snug">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-[15px] font-semibold text-foreground">{selectedName}</span>
              <ConversationStatusBadge status={selectedConversation.status} />
            </div>
            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span>{t(`line.channel.${selectedConversation.platform ?? "line"}`, { defaultValue: "LINE" })}</span>
              {selectedConversation.lineMember?.lineUserId && (
                <>
                  <span>·</span>
                  <span
                    title={selectedConversation.lineMember.lineUserId}
                    className="max-w-[16ch] truncate font-mono"
                  >
                    {selectedConversation.lineMember.lineUserId}
                  </span>
                </>
              )}
              {selectedConversation.lineMember?.lastActiveAt && (
                <span className="hidden truncate md:inline">
                  · {t("line.lastActive", { time: formatTime(selectedConversation.lineMember.lastActiveAt) })}
                </span>
              )}
            </span>
          </div>
        </div>
      ) : (
        <p className="font-semibold text-foreground">{t("line.selectConversation")}</p>
      )}
      <div className="flex shrink-0 items-center gap-2">
        {selectedConversation && (
          <>
            <BotModeSelect conversation={selectedConversation} />
            <Button
              variant="outline"
              size="icon"
              aria-label={t("line.customerInfo")}
              aria-pressed={isInfoOpen}
              className={`size-[38px] cursor-pointer rounded-[10px] text-foreground shadow-none max-xl:hidden ${isInfoOpen ? "bg-muted" : ""}`}
              onClick={() => setIsInfoOpen((value) => !value)}
            >
              <SidebarToggleIcon className="size-4 rotate-180" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("line.settings")}
              className="size-[38px] rounded-[10px] text-foreground shadow-none"
            >
              <Ellipsis className="size-4" />
            </Button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="-mx-4 h-[calc(100svh-62px)] overflow-hidden md:-mx-6">
      <div
        className={`grid h-full w-full grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden bg-background xl:grid-rows-none ${
          isInboxOpen
            ? showInfoPanel
              ? "xl:grid-cols-[335px_minmax(0,1fr)_320px]"
              : "xl:grid-cols-[335px_minmax(0,1fr)]"
            : showInfoPanel
              ? "xl:grid-cols-[76px_minmax(0,1fr)_320px]"
              : "xl:grid-cols-[76px_minmax(0,1fr)]"
        }`}
      >
        <aside
          className={`min-h-0 min-w-0 flex-col border-b bg-background xl:flex xl:border-b-0 xl:border-r ${
            isChatOpenOnMobile ? "hidden" : "flex"
          }`}
        >
          {isInboxOpen && (
            <>
              <div className="shrink-0 px-5 pb-3 pt-4">
                <ChannelChips value={channel} counts={channelCounts} onChange={setChannel} />
              </div>

              <div className="flex shrink-0 gap-2 border-t px-5 pb-3 pt-3">
                <div className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-xl bg-muted px-3">
                  <SearchIcon className="size-[15px] shrink-0 text-muted-foreground" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    // backend รับคำค้นไม่เกิน 100 ตัวอักษร
                    maxLength={100}
                    aria-label={t("line.searchPlaceholder")}
                    className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    placeholder={t("line.searchPlaceholder")}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsNewestFirst((value) => !value)}
                  title={isNewestFirst ? t("line.newestFirst") : t("line.oldestFirst")}
                  aria-label={isNewestFirst ? t("line.newestFirst") : t("line.oldestFirst")}
                  className={`flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors hover:bg-accent ${
                    isNewestFirst ? "bg-background text-normal" : "bg-muted text-foreground"
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                    <path d="M4 6h16M7 12h10M10 18h4" />
                  </svg>
                </button>
              </div>

              <QuickFilterTabs value={quickFilter} counts={tabCounts} onChange={setQuickFilter} />
            </>
          )}

          <div
            onScroll={(event) => loadMoreAtListEnd(event.currentTarget)}
            // รายการสั้นกว่าจอจะไม่มี scroll ให้จับ จึงดูจากการหมุนเมาส์ลงด้วย
            onWheel={(event) => event.deltaY > 0 && loadMoreAtListEnd(event.currentTarget)}
            className={`min-h-0 flex-1 overflow-y-auto pb-2 transition-opacity ${isInboxOpen ? "pl-0 pr-2" : "px-1.5 pt-2"} ${
              isPlaceholderData ? "opacity-60" : ""
            }`}
          >
            {conversationsQuery.isLoading && (
              <div className="px-3 py-3 text-xs text-muted-foreground">{t("line.loading")}</div>
            )}

            {conversationsQuery.isError && (
              <div className="px-3 py-3 text-xs text-destructive">{t("line.error")}</div>
            )}

            {!conversationsQuery.isLoading && !conversationsQuery.isError && conversations.length === 0 && (
              <div className="px-3 py-3 text-xs text-muted-foreground">{t("line.empty")}</div>
            )}

            {conversations.map((conversation) => {
              const isActive = conversation.id === selectedConversation?.id;
              const displayName = conversation.lineMember?.displayName ?? t("line.defaultUser");
              const preview = getMessagePreview(conversation.lastMessage, conversation.lastMessageType);
              const hasUnreadNotification = unreadNotificationConversationIds.has(
                conversation.id
              );
              const hasReadNotification = readNotificationConversationIds.has(
                conversation.id
              );
              const rowTag = rowTagOf(conversation);
              // แชทที่อ่านแล้วและไม่มีป้ายสถานะ: จางเฉพาะข้อความล่าสุด (ยกเว้นแถวที่เลือกอยู่)
              const fadeMessage =
                !isActive && !hasReadNotification && conversation.unreadCount === 0 && rowTag === null;
              const isUnread = conversation.unreadCount > 0 || hasUnreadNotification;
              // ห้องที่มีข้อความใหม่ต้องไม่จาง แม้เคยมีแจ้งเตือนที่อ่านแล้ว
              const rowOpacity = !isActive && !isUnread && hasReadNotification ? "opacity-70" : "";
              const rowBg = isActive || isUnread ? "bg-muted" : "hover:bg-accent/60";

              return (
                <button
                  key={`${conversation.platform ?? "line"}:${conversation.id}`}
                  type="button"
                  aria-current={isActive}
                  onClick={() => handleSelectConversation(conversation.id)}
                  className={`relative flex w-full cursor-pointer items-start gap-3 rounded-sm px-3 text-left transition-colors ${rowBg} ${rowOpacity} ${
                    isInboxOpen ? "py-[15px]" : "justify-center py-3"
                  }`}
                >
                  <div className="relative shrink-0">
                    <Avatar
                      name={displayName}
                      src={conversation.lineMember?.pictureUrl}
                      size="sm"
                    />
                    {!isInboxOpen && conversation.unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 h-4 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-4 text-primary-foreground">
                        {conversation.unreadCount}
                      </span>
                    )}
                    {isInboxOpen && <PlatformBadge platform={conversation.platform} />}
                  </div>
                  {isInboxOpen && (
                    <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <h4
                            className={`truncate text-sm text-foreground/80 ${
                              conversation.unreadCount > 0 ? "font-semibold" : "font-medium"
                            }`}
                          >
                            {displayName}
                          </h4>
                          {rowTag && <ConversationRowTag tag={rowTag} />}
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {formatTime(conversation.lastMessageAt)}
                        </span>
                      </div>
                      {/* line 2: ข้อความล่าสุด (หรือชื่อคนที่กำลังพิมพ์) */}
                      <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                        <RowPresence channel={toPresenceChannel(conversation.platform)} conversationId={conversation.id}>
                          <span
                            className={`min-w-0 flex-1 truncate text-[13px] text-normal ${fadeMessage ? "opacity-70" : ""}`}
                          >
                            {preview}
                          </span>
                        </RowPresence>
                        <RowViewers channel={toPresenceChannel(conversation.platform)} conversationId={conversation.id} />
                        {conversation.unreadCount > 0 && (
                          <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-primary px-[5px] text-[11px] font-semibold text-primary-foreground">
                            {conversation.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}

            {/* ระหว่างรอผลของตัวกรองใหม่ hasNextPage ยังเป็นของรายการเดิม จึงซ่อนปุ่มไว้ก่อน */}
            {hasNextPage && !isPlaceholderData && (
              <button
                type="button"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-muted-foreground transition hover:bg-accent/60 hover:text-foreground disabled:cursor-wait disabled:opacity-60"
              >
                {isInboxOpen ? t(isFetchingNextPage ? "line.loading" : "line.showMore") : ""}
                <ChevronDown className="size-3.5" />
              </button>
            )}

            {isInboxOpen && !hasNextPage && !isPlaceholderData && conversations.length > 0 && (
              <p className="pb-6 pt-4 text-center text-xs text-muted-foreground">
                {t("line.conversationCount", { count: conversations.length })}
              </p>
            )}
          </div>
        </aside>

        <main
          {...dropProps}
          className={`relative min-h-0 min-w-0 w-full flex-col bg-background xl:flex ${
            isChatOpenOnMobile ? "flex" : "hidden"
          }`}
        >
          {isDragging && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-20 bg-background/85 p-3"
            >
              <div className="flex h-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-foreground/30 text-foreground">
                <ImageIcon className="size-8" strokeWidth={1.6} />
                <p className="text-sm font-medium">{t("line.image.dropHint")}</p>
              </div>
            </div>
          )}

          <header className="flex min-h-16 shrink-0 items-center border-b px-4 py-2.5 sm:px-6">
            {conversationHeader}
          </header>

          <div
            ref={messageListRef}
            onScroll={handleMessagesScroll}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            <div className="mx-auto flex w-full max-w-[880px] flex-col px-4 pb-6 pt-7 sm:px-6">
              {messagesQuery.isFetchingNextPage && (
                <div className="mx-auto mb-3 w-fit rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                  {t("line.loadingOlder")}
                </div>
              )}

              {messagesQuery.isLoading && selectedConversation && (
                <div className="mx-auto w-fit rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
                  Loading messages...
                </div>
              )}

              {messagesQuery.isError && (
                <div className="mx-auto w-fit rounded-full bg-muted px-3 py-1 text-sm text-destructive">
                  Failed to load messages
                </div>
              )}

              {!messagesQuery.isLoading && selectedConversation && messages.length === 0 && (
                <div className="mx-auto w-fit rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
                  No messages yet
                </div>
              )}

              {!selectedConversation && (
                <div className="mx-auto w-fit rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
                  Select a conversation from the inbox
                </div>
              )}

              {messages.map((message, index) => {
                const sender = normalizeSender(message.sender);
                const isUser = sender === "USER";
                const isAdmin = sender === "ADMIN";
                const isAi = sender === "AI";
                // แอดมินที่ถูกลบหรือข้อความแอดมินที่ import มาไม่มีชื่อ แสดงว่า "แอดมิน" แทน ไม่ให้กลายเป็น AI
                const senderLabel = message.sentByAdminName || (isAdmin ? t("line.adminLabel") : "AI");
                // ข้อความต่อกันจากคนเดิมชิดกัน 4px เปลี่ยนคนห่าง 16px
                const prev = messages[index - 1];
                const sameSender =
                  prev && (normalizeSender(prev.sender) === "USER") === isUser;
                const gap = index === 0 ? "" : sameSender ? "mt-1" : "mt-4";

                if (isUser) {
                  // รูปสติกเกอร์แสดงลอย ๆ ไม่มีกรอบ bubble เหมือนในแอปแชท
                  const bareSticker = normalizeType(message.messageType) === "STICKER" && Boolean(message.mediaUrl);
                  return (
                    <div key={message.id} className={`flex items-end gap-2.5 ${gap}`}>
                      <Avatar name={selectedName} src={selectedConversation?.lineMember?.pictureUrl} size="xs" />
                      <div className="flex max-w-[70%] flex-col gap-1">
                        <div
                          className={
                            bareSticker
                              ? "text-sm text-foreground"
                              : "rounded-[18px_18px_18px_6px] bg-muted px-3.5 py-2.5 text-sm leading-[1.55] text-foreground"
                          }
                        >
                          <MessageContent
                            message={message}
                            imageLoading={isImageLoading(message.id)}
                            onImageError={onImageError}
                          />
                        </div>
                        <span className="pl-1 font-mono text-[11px] text-muted-foreground">
                          {formatTime(message.createdAt)}
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={message.id} className={`flex justify-end ${gap}`}>
                    <div className="flex max-w-[70%] flex-col items-end gap-1">
                      <div className="rounded-[18px_18px_6px_18px] bg-muted px-3.5 py-2.5 text-sm leading-[1.55] text-foreground">
                        <MessageContent
                            message={message}
                            imageLoading={isImageLoading(message.id)}
                            onImageError={onImageError}
                          />
                      </div>
                      <span className="flex items-center gap-1.5 pr-1 text-[11px] text-muted-foreground">
                        {isAi && <GeminiSparkle />}
                        {t("line.repliedBy", { name: senderLabel })}
                        <span className="font-mono">
                          · {formatTime(message.createdAt)}
                          {isAdmin && message.sentStatus ? ` · ${message.sentStatus}` : ""}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <footer className="mx-auto w-full max-w-[880px] shrink-0 px-4 pb-4 sm:px-6 sm:pb-6">
            <RoomPresenceBar channel={presenceChannel} conversationId={selectedConversation?.id} />
            <div className="flex flex-col gap-1.5 rounded-2xl border bg-background py-2.5 pl-4 pr-3 shadow-[rgba(0,0,0,0.04)_0px_4px_14px]">
              {attachment && (
                <div className="pb-1 pt-2">
                  <ImageAttachment
                    file={attachment.file}
                    disabled={isSending}
                    onRemove={() => setAttachment(null)}
                    onReplace={attachImage}
                  />
                </div>
              )}
              <Textarea
                value={reply}
                onChange={(event) => {
                  setDraft(openRoomId, event.target.value);
                  presenceDraft.onChange(event.target.value);
                }}
                onBlur={() => presenceDraft.stop()}
                onKeyDown={handleReplyKeyDown}
                onPaste={(event) => {
                  const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
                  if (!file) return;
                  event.preventDefault();
                  attachImage(file);
                }}
                disabled={!selectedConversation || isSending}
                placeholder={t("line.replyPlaceholder")}
                aria-label={t("line.replyPlaceholder")}
                rows={2}
                className="max-h-32 min-h-0 resize-none rounded-none border-0 bg-transparent px-0 py-1 text-[15px] leading-normal shadow-none focus-visible:ring-0 dark:bg-transparent md:text-[15px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept={CHAT_IMAGE_ACCEPT}
                    className="hidden"
                    onChange={(event) => {
                      attachImage(event.target.files?.[0]);
                      // เลือกรูปเดิมซ้ำได้หลังเอาออก
                      event.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => imageInputRef.current?.click()}
                    disabled={!selectedConversation || isSending}
                    aria-label={t("line.image.attach")}
                    title={t("line.image.attach")}
                    className="size-8 rounded-full text-muted-foreground hover:text-foreground"
                  >
                    <ImageIcon className="size-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="hidden text-xs text-muted-foreground sm:inline">{t("line.sendHint")}</span>
                  <Button
                    onClick={sendReply}
                    disabled={(!reply.trim() && !attachment) || !selectedConversation || isSending}
                    className="h-[38px] rounded-full bg-foreground pl-3.5 pr-4 text-sm text-background hover:bg-foreground/85"
                  >
                    <ArrowUp className="size-3.5" strokeWidth={2.2} />
                    {isSending ? t("line.sending") : t("line.send")}
                  </Button>
                </div>
              </div>
              {sendStates[openRoomId] === "failed" && (
                <p className="pt-1 text-xs text-destructive">{t("line.sendFailed")}</p>
              )}
            </div>
          </footer>
        </main>

        {showInfoPanel && selectedConversation && (
          <CustomerPanel
            conversation={selectedConversation}
            messages={messages}
            onClose={() => setIsInfoOpen(false)}
          />
        )}
      </div>
    </div>
  );
};
