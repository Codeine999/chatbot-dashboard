import { api } from "@/api/api";
import i18n from "@/i18n";
import type {
  BotMode,
  BotModeResponse,
  LineChatHistory,
  LineChatSender,
  LineConversation,
  ResumeBotResponse,
  RoomStatusResponse,
  SettableRoomStatus,
} from "../types/lineChat.type";
import { CHAT_IMAGE_TIMEOUT_MS, toChatImageForm } from "../utils/chatImage";
import { fallbackAvatar } from "../utils/fallbackAvatar";

/**
 * Facebook Messenger inbox: backend เก็บห้องของช่องทางที่ไม่ใช่ LINE ในตาราง channel*
 * รูปร่างข้อมูลคล้าย LINE แต่ไม่เหมือน จึงแปลงเป็น LineConversation / LineChatHistory
 * ที่หน้าแชทใช้อยู่ที่ชั้นนี้ชั้นเดียว ส่วนอื่นของหน้าไม่ต้องรู้ว่าห้องมาจากช่องทางไหน
 */
const BASE = "/admin/channels/facebook/conversations";

export type ChannelRoom = {
  id: string;
  status: string;
  lastMessage: string;
  /** ประเภทของข้อความล่าสุดที่ backend เก็บ: TEXT, IMAGE, FILE, STICKER, UNSUPPORTED (ไฟล์แนบที่ยังไม่รองรับ) */
  lastMessageType?: string;
  lastMessageAt: string;
  unreadCount: number;
  contact: {
    id: string;
    displayName: string | null;
    pictureUrl?: string | null;
  };
  botMode?: BotMode;
  botMuteUntil?: string | null;
};

type ChannelMessage = {
  id: string;
  conversationId: string;
  sender: string;
  messageType: string;
  text: string | null;
  /** เฉพาะ IMAGE / FILE / STICKER: signed URL, null = backend ยังดาวน์โหลดไม่เสร็จหรือดาวน์โหลดไม่สำเร็จ */
  mediaUrl?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  sentStatus: string;
  metadata?: { adminName?: unknown } | null;
  createdAt: string;
};

/** ข้อความล่าสุดที่เป็นไฟล์แนบ: backend เก็บข้อความนี้ไว้เป็น "[attachment]" ให้แสดงเป็นข้อความที่แปลแล้ว */
const ATTACHMENT_PREVIEW = "[attachment]";

export const toFacebookConversation = (room: ChannelRoom): LineConversation => {
  const unsupported = room.lastMessageType === "UNSUPPORTED";
  return {
    id: room.id,
    lineMemberId: room.contact.id,
    status: room.status,
    lastMessage:
      unsupported || room.lastMessage === ATTACHMENT_PREVIEW
        ? i18n.t("chat:line.message.unsupported")
        : room.lastMessage,
    // IMAGE / FILE / STICKER ได้ป้ายเหมือน LINE ส่วนไฟล์แนบอื่น UI ไม่มีป้ายชนิดไฟล์ จึงแสดงเป็นข้อความที่แปลแล้ว
    lastMessageType:
      room.lastMessageType === "IMAGE" || room.lastMessageType === "FILE" || room.lastMessageType === "STICKER"
        ? room.lastMessageType
        : "TEXT",
    lastMessageAt: room.lastMessageAt,
    unreadCount: room.unreadCount,
    // ชื่อและรูปมาจาก Facebook ตอนลูกค้าทักครั้งแรก ดึงไม่ได้ใช้ชื่อสำรอง และรูปสัตว์ที่ผูกกับลูกค้าคนนั้น
    lineMember: {
      id: room.contact.id,
      lineUserId: "",
      displayName: room.contact.displayName ?? i18n.t("chat:line.facebookUser"),
      pictureUrl: room.contact.pictureUrl || fallbackAvatar(room.contact.id),
      lastActiveAt: room.lastMessageAt,
    },
    botMode: room.botMode ?? "auto",
    botMuteUntil: room.botMuteUntil ?? null,
    platform: "messenger",
  };
};

type MessageBody = Pick<LineChatHistory, "messageType" | "text" | "mediaUrl" | "fileName" | "fileSize">;

/** รูปและไฟล์ใช้ bubble เดียวกับ LINE ชนิดอื่นแสดงเป็นข้อความตัวอักษร */
const toMessageBody = ({ messageType, text, mediaUrl, fileName, fileSize }: ChannelMessage): MessageBody => {
  if (messageType === "IMAGE") return { messageType: "IMAGE", text: null, mediaUrl };
  if (messageType === "FILE") return { messageType: "FILE", text: null, mediaUrl, fileName, fileSize };
  // สติกเกอร์ (รวมปุ่มไลก์) backend เก็บรูปไว้เหมือนรูปลูกค้า ไม่มี stickerId แบบ LINE
  if (messageType === "STICKER") return { messageType: "STICKER", text: null, mediaUrl };
  // ไฟล์แนบที่ระบบยังไม่รองรับ backend เก็บเป็น UNSUPPORTED ไม่มีข้อความ
  const readableText = messageType === "UNSUPPORTED" ? null : text;
  return { messageType: "TEXT", text: readableText || i18n.t("chat:line.message.unsupported") };
};

export const toFacebookMessage = (message: ChannelMessage): LineChatHistory => {
  const sender = message.sender.toUpperCase() as LineChatSender;
  const adminName = message.metadata?.adminName;
  return {
    id: message.id,
    conversationId: message.conversationId,
    lineMemberId: "",
    sender,
    // backend ยังไม่เก็บว่าแอดมินคนไหนตอบ ไม่ใส่ชื่อ UI จะเขียนว่า AI ผิดคน
    sentByAdminId:
      sender === "ADMIN"
        ? typeof adminName === "string" && adminName
          ? adminName
          : i18n.t("chat:line.adminLabel")
        : null,
    ...toMessageBody(message),
    sentStatus: message.sentStatus,
    createdAt: message.createdAt,
  };
};

export const facebookChatApi = {
  getConversationMessages: async ({
    conversationId,
    before,
    after,
    limit = 30,
  }: {
    conversationId: string;
    before?: string;
    after?: string;
    limit?: number;
  }): Promise<LineChatHistory[]> => {
    const res = await api.get<ChannelMessage[]>(
      `${BASE}/${conversationId}/messages`,
      {
        params: { before, after, limit },
      },
    );
    return res.data.map(toFacebookMessage);
  },

  /** clientRequestId (UUID) กันส่งซ้ำ เหมือนฝั่ง LINE */
  sendMessage: async ({
    conversationId,
    text,
    clientRequestId,
  }: {
    conversationId: string;
    text: string;
    clientRequestId: string;
  }): Promise<LineChatHistory> => {
    const res = await api.post<ChannelMessage>(
      `${BASE}/${conversationId}/messages`,
      {
        text,
        clientRequestId,
      },
    );
    return toFacebookMessage(res.data);
  },

  /** ส่งรูปผ่าน Messenger (ส่งได้ภายใน 24 ชั่วโมงหลังลูกค้าทักล่าสุด เหมือนข้อความ) */
  sendImage: async ({
    conversationId,
    file,
    clientRequestId,
  }: {
    conversationId: string;
    file: File;
    clientRequestId: string;
  }): Promise<LineChatHistory> => {
    const res = await api.post<ChannelMessage>(
      `${BASE}/${conversationId}/images`,
      toChatImageForm(file, clientRequestId),
      { headers: { "Content-Type": undefined }, timeout: CHAT_IMAGE_TIMEOUT_MS },
    );
    return toFacebookMessage(res.data);
  },

  markRead: async (
    conversationId: string,
  ): Promise<{ id: string; unreadCount: 0 }> => {
    const res = await api.post<{ id: string; unreadCount: 0 }>(
      `${BASE}/${conversationId}/read`,
    );
    return res.data;
  },

  adminHold: async (conversationId: string): Promise<BotModeResponse> => {
    const res = await api.post<BotModeResponse>(
      `${BASE}/${conversationId}/admin-hold`,
    );
    return res.data;
  },

  /** backend ตอบแค่ botMode ไม่มีเวลาหมด (พักถึงกว่าจะเปิดกลับ สูงสุด 7 วัน) */
  pauseBot: async (conversationId: string): Promise<BotModeResponse> => {
    const res = await api.post<Partial<BotModeResponse>>(
      `${BASE}/${conversationId}/pause-bot`,
    );
    return {
      ...res.data,
      botMode: "paused",
      botMuteUntil: res.data.botMuteUntil ?? null,
    };
  },

  resumeBot: async (conversationId: string): Promise<ResumeBotResponse> => {
    const res = await api.post<ResumeBotResponse>(
      `${BASE}/${conversationId}/resume-bot`,
    );
    return res.data;
  },

  setStatus: async (conversationId: string, status: SettableRoomStatus): Promise<RoomStatusResponse> => {
    const res = await api.patch<RoomStatusResponse>(`${BASE}/${conversationId}/status`, { status });
    return res.data;
  },
};
