import { api } from "@/api/api";
import type { LineConversation } from "../types/lineChat.type";
import { toFacebookConversation, type ChannelRoom } from "./facebookChat.service";

/**
 * รายการห้องของหน้าแชท: backend รวม LINE + Facebook เป็นรายการเดียว (cursor เดียว)
 * กรองช่องทาง / สถานะ / ยังไม่อ่าน / คำค้น และเรียงลำดับให้ทั้งตาราง หน้าเว็บไม่ต้องกรองเองอีก
 */
const BASE = "/admin/inbox/conversations";

/** ชิปช่องทางของหน้าแชท ("messenger" = Facebook) */
export type InboxChannel = "all" | "line" | "messenger";

/** แท็บกรองด่วน */
export type InboxQuickFilter = "all" | "unread" | "waiting" | "done";

export type InboxListParams = {
  channel: InboxChannel;
  filter: InboxQuickFilter;
  /** คำค้น ว่าง = ไม่ค้น */
  q: string;
  order: "newest" | "oldest";
};

export type ConversationPage = {
  items: LineConversation[];
  /** ว่าง = หน้าสุดท้าย */
  nextCursor: string | null;
};

/** จำนวนห้องของกลุ่มหนึ่ง นับจาก DB ทั้งตาราง ไม่ขึ้นกับหน้าที่โหลด */
export type InboxCountGroup = {
  all: number;
  unread: number;
  status: { waitingAdmin: number; open: number; done: number };
};

export type InboxCounts = {
  /** รวมทุกช่องทาง */
  allChannels: InboxCountGroup;
  lineChannels: InboxCountGroup;
  facebookChannels: InboxCountGroup;
};

/** ห้องจาก backend: LINE ใช้รูปเดียวกับ LineConversation ส่วน Facebook ต้องแปลง */
type InboxRoom =
  | (Omit<LineConversation, "platform"> & { platform: "line" })
  | (ChannelRoom & { platform: "facebook" });

const isFacebookPlatform = (platform: unknown) => {
  const normalized = String(platform ?? "").toLowerCase();
  return normalized === "facebook" || normalized === "messenger";
};

const toConversation = (room: InboxRoom): LineConversation =>
  isFacebookPlatform(room.platform)
    ? toFacebookConversation(room as ChannelRoom)
    : { ...(room as Omit<LineConversation, "platform">), platform: "line" };

const toQuery = ({ channel, filter, q, order }: InboxListParams) => ({
  channel: channel === "messenger" ? "facebook" : channel,
  status: filter === "waiting" ? "waiting_admin" : filter === "done" ? "done" : undefined,
  unread: filter === "unread" ? true : undefined,
  q: q.trim() || undefined,
  order,
});

export const inboxConversationsApi = {
  getConversations: async (
    params: InboxListParams & { limit: number; cursor?: string }
  ): Promise<ConversationPage> => {
    const res = await api.get<{ items?: InboxRoom[]; nextCursor?: string | null }>(BASE, {
      params: { ...toQuery(params), limit: params.limit, cursor: params.cursor },
    });
    const items = Array.isArray(res.data?.items) ? res.data.items : [];
    return { items: items.map(toConversation), nextCursor: res.data?.nextCursor ?? null };
  },

  getCounts: async (): Promise<InboxCounts> => {
    const res = await api.get<InboxCounts>(`${BASE}/counts`);
    return res.data;
  },

  /** ห้องเดียว: ใช้กับห้องที่เปิดอยู่แต่ไม่อยู่ในรายการที่กรองไว้ หรือเปิดจากแจ้งเตือน */
  getConversation: async (conversationId: string): Promise<LineConversation> => {
    const res = await api.get<InboxRoom>(`${BASE}/${conversationId}`);
    return toConversation(res.data);
  },
};
