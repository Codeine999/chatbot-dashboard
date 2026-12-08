import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import i18n from "@/i18n";
import { getApiErrorMessage } from "@/api/api";
import { inboxApi } from "../services/inboxApi";
import { CHAT_FILE_MAX_BYTES } from "../utils/chatFile";
import { chatAttachmentErrorMessage, chatDeliveryStatusMessage } from "../utils/chatSendError";
import {
  inboxConversationsApi,
  type ConversationPage,
  type InboxListParams,
} from "../services/inboxConversations.service";
import type {
  BotMode,
  ConversationPlatform,
  LineChatHistory,
  LineConversation,
  SettableRoomStatus,
} from "../types/lineChat.type";

const POLL_INTERVAL_MS = 2000;
const MESSAGE_PAGE_SIZE = 20;

/** ห้องต่อหน้าของรายการแชท: โหลดทีละหน้า ไม่โหลดทุกห้องทีเดียว */
const CONVERSATION_PAGE_SIZE = 11;

/**
 * prefix ของ cache ห้องทั้งหมด (รายการทุกตัวกรอง จำนวนห้อง และห้องเดี่ยว)
 * invalidate ด้วย prefix นี้จึงรีเฟรชทั้งรายการและตัวเลขพร้อมกัน
 */
export const INBOX_CONVERSATIONS_KEY = ["inbox-conversations"] as const;
const COUNTS_KEY = [...INBOX_CONVERSATIONS_KEY, "counts"] as const;
const roomKey = (conversationId: string) => [...INBOX_CONVERSATIONS_KEY, "room", conversationId] as const;

const EMPTY_ROOMS: LineConversation[] = [];

/**
 * รายการห้องตามช่องทาง / แท็บ / คำค้น / ลำดับ ที่เลือก ทีละหน้า (cursor)
 * เปลี่ยนตัวเลือกใด ๆ = query ใหม่ เริ่มจากหน้าแรก; poll ดึงหน้าที่โหลดไว้ใหม่ตามลำดับ
 */
export function useConversations(params: InboxListParams) {
  const query = useInfiniteQuery({
    queryKey: [...INBOX_CONVERSATIONS_KEY, "list", params],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      inboxConversationsApi.getConversations({ ...params, limit: CONVERSATION_PAGE_SIZE, cursor: pageParam }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    refetchInterval: POLL_INTERVAL_MS,
    // เปลี่ยนตัวกรองแล้วให้รายการเดิมค้างไว้จนหน้าใหม่มา ไม่กระพริบว่าง
    placeholderData: keepPreviousData,
    // ห้องที่ขยับขึ้นมาระหว่างโหลดหน้าถัดไปอาจซ้ำข้ามหน้า จึงตัดซ้ำตาม platform + id
    select: (data) => {
      const seen = new Set<string>();
      return data.pages
        .flatMap((page) => page.items)
        .filter((room) => {
          const key = `${room.platform}:${room.id}`;
          return seen.has(key) ? false : (seen.add(key), true);
        });
    },
  });

  return { ...query, data: query.data ?? EMPTY_ROOMS };
}

/** จำนวนห้อง (ทุกช่องทาง / LINE / Facebook) สำหรับชิปและแท็บ ไม่ขึ้นกับหน้าที่โหลด */
export function useConversationCounts() {
  return useQuery({
    queryKey: COUNTS_KEY,
    queryFn: inboxConversationsApi.getCounts,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

const isUnreachableRoomError = (error: unknown) => {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === 400 || status === 403 || status === 404;
};

/**
 * ห้องที่เปิดอยู่: หาในรายการที่โหลดก่อน ไม่มี (ถูกกรองออก อยู่หน้าหลัง ๆ หรือเปิดจากแจ้งเตือน) จึงดึงห้องนั้นห้องเดียว
 * ระหว่างอยู่ในรายการจะเก็บข้อมูลล่าสุดลง cache ของห้องเดี่ยวไว้ หลุดจากรายการ (เช่นสลับแท็บ) จึงแสดงต่อได้ทันทีไม่กระพริบ
 * แล้วค่อยดึงใหม่เบื้องหลัง
 */
export function useSelectedConversation(conversationId: string, conversations: LineConversation[]) {
  const queryClient = useQueryClient();
  const listed = conversationId ? conversations.find((room) => room.id === conversationId) : undefined;

  useEffect(() => {
    if (listed) queryClient.setQueryData(roomKey(listed.id), listed);
  }, [listed, queryClient]);

  const room = useQuery({
    queryKey: roomKey(conversationId),
    queryFn: () => inboxConversationsApi.getConversation(conversationId),
    enabled: Boolean(conversationId) && !listed,
    refetchInterval: (query) => (isUnreachableRoomError(query.state.error) ? false : POLL_INTERVAL_MS),
    retry: false,
  });

  return {
    conversation: listed ?? (conversationId ? room.data : undefined),
    /** ห้องนี้ไม่มีแล้ว รูปแบบ id ผิด หรือไม่ใช่ห้องที่แอดมินคนนี้เปิดได้ */
    isMissing: isUnreachableRoomError(room.error),
  };
}

export function useConversationMessages(
  conversationId?: string,
  platform?: ConversationPlatform
) {
  return useInfiniteQuery({
    queryKey: ["line-conversation-messages", conversationId],
    enabled: Boolean(conversationId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      inboxApi(platform).getConversationMessages({
        conversationId: conversationId ?? "",
        before: pageParam,
        limit: MESSAGE_PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      if (lastPage.length < MESSAGE_PAGE_SIZE) return undefined;
      return lastPage[0]?.createdAt;
    },
  });
}

export function usePollConversationMessages(
  conversationId?: string,
  platform?: ConversationPlatform
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!conversationId) return;

    const queryKey = ["line-conversation-messages", conversationId];

    const pollLatestMessages = async () => {
      const current = queryClient.getQueryData<{
        pages: LineChatHistory[][];
        pageParams: unknown[];
      }>(queryKey);

      const messages = current?.pages?.flat() ?? [];
      const latestMessage = messages.reduce<LineChatHistory | undefined>(
        (latest, message) => {
          if (!latest) return message;
          return new Date(message.createdAt).getTime() >
            new Date(latest.createdAt).getTime()
            ? message
            : latest;
        },
        undefined
      );

      if (!latestMessage) return;

      const newMessages = await inboxApi(platform).getConversationMessages({
        conversationId,
        after: latestMessage.createdAt,
        limit: 100,
      });

      if (newMessages.length === 0) return;

      queryClient.setQueryData(queryKey, (data: any) => {
        if (!data?.pages?.length) return data;

        const existingIds = new Set(
          data.pages.flat().map((message: LineChatHistory) => message.id)
        );
        const uniqueMessages = newMessages.filter(
          (message) => !existingIds.has(message.id)
        );

        if (uniqueMessages.length === 0) return data;

        return {
          ...data,
          pages: data.pages.map((page: LineChatHistory[], index: number) =>
            index === 0 ? [...page, ...uniqueMessages] : page
          ),
        };
      });

      queryClient.invalidateQueries({ queryKey: INBOX_CONVERSATIONS_KEY });
    };

    const intervalId = window.setInterval(() => {
      void pollLatestMessages();
    }, POLL_INTERVAL_MS);

    void pollLatestMessages();

    return () => {
      window.clearInterval(intervalId);
    };
  }, [conversationId, platform, queryClient]);
}

/**
 * ห้องปลายทางของการส่งหนึ่งครั้ง ส่งไปกับ variables ของ mutation เสมอ ห้ามอ่านจากห้องที่เปิดอยู่
 * เพราะแอดมินสลับห้องได้ระหว่างรอ และ useMutation จะใช้ options ของ render ล่าสุด
 */
export type SendTarget = {
  conversationId: string;
  platform?: ConversationPlatform;
};

/** ข้อความที่แอดมินเพิ่งส่ง ใส่ท้ายหน้าล่าสุดทันที ไม่รอ poll (poll ตัดซ้ำตาม id อยู่แล้ว) */
function useAppendSentMessage() {
  const queryClient = useQueryClient();

  return (message: LineChatHistory, { conversationId }: SendTarget) => {
    queryClient.setQueryData(
      ["line-conversation-messages", conversationId],
      (current: InfiniteData<LineChatHistory[]> | undefined) => {
        if (!current?.pages?.length) return current;
        if (current.pages.some((page) => page.some((item) => item.id === message.id))) return current;

        return {
          ...current,
          pages: current.pages.map((page, index) => (index === 0 ? [...page, message] : page)),
        };
      }
    );
    void queryClient.invalidateQueries({ queryKey: INBOX_CONVERSATIONS_KEY });
  };
}

export function useSendLineMessage() {
  const appendSent = useAppendSentMessage();

  return useMutation({
    mutationFn: ({ target, text }: { target: SendTarget; text: string }) =>
      inboxApi(target.platform).sendMessage({
        conversationId: target.conversationId,
        text,
        clientRequestId: crypto.randomUUID(),
      }),
    onSuccess: (message, { target }) => appendSent(message, target),
  });
}

/**
 * ส่งรูปของแอดมิน clientRequestId มาจากตอนเลือกรูป กดส่งซ้ำหลังล้มเหลว
 * backend จึงส่งรูปเดิมโดยไม่อัปโหลดหรือส่งซ้ำ
 */
export function useSendChatImage() {
  const appendSent = useAppendSentMessage();

  return useMutation({
    mutationFn: ({ target, file, clientRequestId }: { target: SendTarget; file: File; clientRequestId: string }) =>
      inboxApi(target.platform).sendImage({
        conversationId: target.conversationId,
        file,
        clientRequestId,
      }),
    onSuccess: (message, { target }) => {
      appendSent(message, target);
      // backend ตอบสำเร็จได้แม้รูปยังไม่ถึงลูกค้า จึงต้องดู sentStatus ด้วย
      const problem = chatDeliveryStatusMessage(message.sentStatus, target.platform);
      if (problem) toast[problem.level](problem.text);
    },
    onError: (error) => {
      toast.error(chatAttachmentErrorMessage(error));
    },
  });
}

/** แก้ห้องเดียวในทุก cache ของห้อง (รายการทุกตัวกรองและห้องเดี่ยว) ทันที ไม่ต้องรอ poll รอบถัดไป */
function patchRoomInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
  platform: ConversationPlatform | undefined,
  update: (room: LineConversation) => LineConversation
) {
  const patch = (room: LineConversation) =>
    room.id === conversationId && (room.platform ?? "line") === (platform ?? "line") ? update(room) : room;
  queryClient.setQueriesData<InfiniteData<ConversationPage> | LineConversation>(
    { queryKey: INBOX_CONVERSATIONS_KEY },
    (current) => {
      if (!current) return current;
      if ("pages" in current) {
        return {
          ...current,
          pages: current.pages.map((page) => ({ ...page, items: page.items.map(patch) })),
        };
      }
      // cache ตัวเลข (counts) ไม่ใช่ห้อง ปล่อยไว้ตามเดิม
      return "lineMember" in current ? patch(current) : current;
    }
  );
}

/**
 * ตั้งสถานะห้องเอง (done = แชทจบแล้ว / open = เปิดอีกครั้ง) แก้ cache ทันที แล้วรีเฟรชรายการกับตัวเลข
 * (ห้องย้ายแท็บ: รายการที่กรองไว้จะเอาห้องออกหลังรีเฟรช)
 */
export function useSetConversationStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      conversationId,
      platform,
      status,
    }: {
      conversationId: string;
      platform?: ConversationPlatform;
      status: SettableRoomStatus;
      /** true = ไม่แสดง toast สำเร็จ (เป็นขั้นหนึ่งของการเปลี่ยนโหมดที่มี toast ของตัวเองอยู่แล้ว) */
      silent?: boolean;
    }) => inboxApi(platform).setStatus(conversationId, status),
    onSuccess: (result, { conversationId, platform, status, silent }) => {
      patchRoomInCache(queryClient, conversationId, platform, (room) => ({
        ...room,
        status: result?.status ?? status,
      }));
      void queryClient.invalidateQueries({ queryKey: INBOX_CONVERSATIONS_KEY });
      if (!silent) toast.success(i18n.t(status === "done" ? "chat:line.done.marked" : "chat:line.done.reopened"));
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, i18n.t("chat:line.done.failed")));
    },
  });
}

const BOT_MODE_TOAST: Record<BotMode, { ok: string; failed: string }> = {
  auto: { ok: "chat:line.bot.resumed", failed: "chat:line.bot.resumeFailed" },
  admin: { ok: "chat:line.bot.held", failed: "chat:line.bot.holdFailed" },
  paused: { ok: "chat:line.bot.paused", failed: "chat:line.bot.pauseFailed" },
  done: { ok: "chat:line.done.marked", failed: "chat:line.done.failed" },
};

/** เปลี่ยนโหมดห้อง: auto = resume-bot, admin = admin-hold, paused = pause-bot, done = ปิดการสนทนา */
export function useChangeBotMode() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      mode,
      platform,
      currentMode,
      isClosed,
    }: {
      conversationId: string;
      mode: BotMode;
      platform?: ConversationPlatform;
      /** โหมดบอทปัจจุบันของห้อง ใช้ตัดสินใจว่าต้องเรียก resume-bot เพิ่มหรือไม่ */
      currentMode?: BotMode;
      /** true = ห้องอยู่ในสถานะ done ต้องเปิดกลับเป็น open ก่อนเปลี่ยนเป็นโหมดอื่น */
      isClosed?: boolean;
      /** true = ไม่แสดง toast สำเร็จ */
      silent?: boolean;
    }) => {
      const api = inboxApi(platform);

      if (mode === "done") {
        // done = แชทจบแล้ว แต่ AI ต้องตอบอัตโนมัติเหมือน open: บอทพัก/แอดมินดูแลอยู่ให้คืนเป็น auto ด้วย
        // (resume-bot ไม่เปลี่ยนห้องที่ done กลับเป็น open)
        const statusRes = await api.setStatus(conversationId, "done");
        if (currentMode && currentMode !== "auto" && currentMode !== "done") {
          await api.resumeBot(conversationId);
        }
        return {
          status: statusRes?.status ?? "done",
          botMode: "done" as const,
          botMuteUntil: null,
        };
      }

      if (isClosed) {
        const statusRes = await api.setStatus(conversationId, "open");
        if (mode === "auto" && (currentMode === "auto" || currentMode === "done")) {
          return {
            status: statusRes?.status ?? "open",
            botMode: "auto" as const,
            botMuteUntil: null,
          };
        }
      }

      if (mode === "admin") {
        const res = await api.adminHold(conversationId);
        return { ...res, status: res.status ?? (isClosed ? "open" : undefined) };
      }
      if (mode === "paused") {
        const res = await api.pauseBot(conversationId);
        return { ...res, status: res.status ?? (isClosed ? "open" : undefined) };
      }
      // resume-bot ตอบแค่ status ให้ถือว่ากลับเป็น auto
      const res = await api.resumeBot(conversationId);
      return { status: res.status ?? (isClosed ? "open" : undefined), botMode: "auto" as const, botMuteUntil: null };
    },
    onSuccess: (result, { conversationId, mode, platform, isClosed, silent }) => {
      // แก้ห้องใน cache ทันที ไม่รอ poll รอบถัดไป
      patchRoomInCache(queryClient, conversationId, platform, (room) => ({
        ...room,
        botMode: result.botMode,
        botMuteUntil: result.botMuteUntil,
        status: result.status ?? room.status,
      }));
      void queryClient.invalidateQueries({ queryKey: INBOX_CONVERSATIONS_KEY });
      if (!silent) {
        const toastKey = isClosed && mode === "auto" ? "chat:line.done.reopened" : BOT_MODE_TOAST[mode].ok;
        toast.success(i18n.t(toastKey));
      }
    },
    onError: (error, { mode }) => {
      toast.error(getApiErrorMessage(error, i18n.t(BOT_MODE_TOAST[mode].failed)));
    },
  });
}

/**
 * เคลียร์ unreadCount ของห้องที่แอดมินเปิดอยู่ หลังโหลดข้อความแล้ว
 * และเคลียร์อีกครั้งเมื่อมีข้อความใหม่เข้ามาขณะเปิดห้องค้างไว้ (ยิงครั้งเดียวต่อค่า unreadCount)
 */
export function useMarkLineConversationRead(
  conversationId: string | undefined,
  unreadCount: number | undefined,
  ready: boolean,
  platform?: ConversationPlatform,
  /** false = เปิดห้องดูเฉย ๆ ไม่นับว่าอ่าน (เช่น dev เข้ามาตรวจระบบ) */
  enabled = true
) {
  const queryClient = useQueryClient();
  const sentRef = useRef("");
  const [retryTick, setRetryTick] = useState(0);
  const failuresRef = useRef(0);

  useEffect(() => {
    if (!conversationId || !enabled) return;
    // กลับเป็น 0 แล้ว: ถ้ามีข้อความใหม่จนได้ค่าเดิมซ้ำ (เช่น 2 -> 0 -> 2) ต้องยิงใหม่ได้
    if (!unreadCount) {
      sentRef.current = "";
      failuresRef.current = 0;
      return;
    }
    if (!ready) return;
    const key = `${conversationId}:${unreadCount}`;
    if (sentRef.current === key) return;
    sentRef.current = key;

    inboxApi(platform)
      .markRead(conversationId)
      .then(() => queryClient.invalidateQueries({ queryKey: INBOX_CONVERSATIONS_KEY }))
      .then(() => {
        failuresRef.current = 0;
      })
      .catch(() => {
        // ลองใหม่ไม่เกิน 3 ครั้ง (เช่น backend ยังไม่มี endpoint /read จะได้ไม่ยิงซ้ำทุก 5 วินาทีตลอดไป)
        // เลขที่ค้างเป็นแค่ badge ไม่กระทบการใช้งานอื่น
        failuresRef.current += 1;
        if (failuresRef.current >= 3) return;
        sentRef.current = "";
        window.setTimeout(() => setRetryTick((tick) => tick + 1), 5000);
      });
  }, [conversationId, unreadCount, ready, platform, enabled, queryClient, retryTick]);
}

const IMAGE_RETRY_MS = 2000;
const IMAGE_MAX_RETRIES = 5;
const IMAGE_URL_REFRESH_MIN_MS = 30_000;
/** ไฟล์ใหญ่กว่ารูป backend ให้เวลาดาวน์โหลด 30 วินาที */
const FILE_MAX_RETRIES = 15;
/** ไฟล์เก่าที่ยังไม่มีลิงก์ = ดาวน์โหลดไม่สำเร็จ ไม่ต้องถามซ้ำ */
const FILE_PENDING_MAX_AGE_MS = 2 * 60_000;

/** ข้อความที่ backend ยังดาวน์โหลดรูป/ไฟล์อยู่ได้ และจำนวนครั้งที่จะถามซ้ำ (0 = ไม่ต้องรอ) */
function mediaRetryLimit({ messageType, fileSize, createdAt, stickerId }: LineChatHistory) {
  const type = messageType.toUpperCase();
  if (type === "IMAGE") return IMAGE_MAX_RETRIES;
  // สติกเกอร์ Facebook backend ดาวน์โหลดรูปเหมือนรูปลูกค้า ส่วนสติกเกอร์ LINE (มี stickerId) ไม่มีรูป ไม่ต้องรอ
  if (type === "STICKER") return stickerId ? 0 : IMAGE_MAX_RETRIES;
  if (type !== "FILE" || (fileSize ?? 0) > CHAT_FILE_MAX_BYTES) return 0;
  return Date.now() - Date.parse(createdAt) < FILE_PENDING_MAX_AGE_MS ? FILE_MAX_RETRIES : 0;
}

/**
 * รูปที่ลูกค้าส่ง (messageType IMAGE):
 * - mediaUrl = null คือรูปยังไม่พร้อม โหลดข้อความซ้ำทุก 2 วินาที สูงสุด 5 ครั้ง แล้วถือว่าแสดงรูปไม่ได้
 * - mediaUrl เป็น signed URL อายุ 15 นาที โหลดรูปไม่ขึ้น (onError) ให้ refetch เพื่อรับ URL ใหม่
 *   (จำกัดไม่เกินครั้งละ 30 วินาที กันวนซ้ำเมื่อรูปเสียจริง)
 */
export function useImageMediaRefresh(
  messages: LineChatHistory[],
  refetch: () => unknown,
  conversationId?: string
) {
  const attemptsRef = useRef(new Map<string, number>());
  const lastUrlRefreshRef = useRef(0);
  const [tick, setTick] = useState(0);

  // ห้องใหม่เริ่มนับใหม่
  useEffect(() => {
    attemptsRef.current = new Map();
  }, [conversationId]);

  const waitingIds = messages
    .filter(
      (message) =>
        !message.mediaUrl &&
        (attemptsRef.current.get(message.id) ?? 0) < mediaRetryLimit(message)
    )
    .map((message) => message.id);
  const waitingKey = waitingIds.join(",");

  useEffect(() => {
    if (!waitingKey) return;
    const timer = window.setTimeout(() => {
      for (const id of waitingKey.split(",")) {
        attemptsRef.current.set(id, (attemptsRef.current.get(id) ?? 0) + 1);
      }
      setTick((value) => value + 1);
      void refetch();
    }, IMAGE_RETRY_MS);
    return () => window.clearTimeout(timer);
    // tick: ให้ effect ตั้งเวลาใหม่หลังแต่ละรอบ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingKey, tick]);

  const onImageError = useCallback(() => {
    const now = Date.now();
    if (now - lastUrlRefreshRef.current < IMAGE_URL_REFRESH_MIN_MS) return;
    lastUrlRefreshRef.current = now;
    void refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { isImageLoading: (id: string) => waitingKey.split(",").includes(id), onImageError };
}
