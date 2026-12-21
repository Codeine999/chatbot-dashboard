export type LineChatSender = "USER" | "ADMIN" | "AI" | "SYSTEM" | "user" | "admin" | "ai" | "system";

export type LineChatMessageType =
  | "TEXT"
  | "IMAGE"
  | "STICKER"
  | "POSTBACK"
  | "FILE"
  | "text"
  | "image"
  | "sticker"
  | "postback"
  | "file";

export type LineMember = {
  id: string;
  memberId?: string | null;
  lineUserId: string;
  displayName: string;
  pictureUrl?: string | null;
  statusMessage?: string | null;
  lastActiveAt?: string | null;
  profileSyncedAt?: string | null;
  /** เกรดลูกค้า เช่น NORMAL / VIP / VVIP */
  grade?: string | null;
};

/** ช่องทางที่ห้องแชทมาจาก ไม่ส่งมาให้ถือเป็น line */
export type ConversationPlatform = "line" | "messenger" | "tiktok" | "application";

export type LineConversation = {
  id: string;
  lineMemberId: string;
  status: string;
  lastMessage: string;
  lastMessageType: LineChatMessageType;
  lastMessageAt: string;
  unreadCount: number;
  lineMember: LineMember;
  /** โหมดบอทจาก backend (อ่านจาก Redis) ไม่ต้องคำนวณจากข้อความ */
  botMode: BotMode;
  /** ISO time ที่บอทจะกลับมาตอบเอง มีค่าเฉพาะตอน botMode = "admin" */
  botMuteUntil: string | null;
  platform?: ConversationPlatform;
  /** เกรดลูกค้า (ถ้า backend ส่งที่ระดับห้อง) */
  grade?: string | null;
};

/** สถานะที่แอดมินตั้งเองได้ (waiting_admin มาจากลูกค้าขอคุยแอดมินเท่านั้น) */
export type SettableRoomStatus = "open" | "done";

/** ผลของ PATCH .../status */
export type RoomStatusResponse = { id: string; status: string };

export type LineChatHistory = {
  id: string;
  conversationId: string;
  lineMemberId: string;
  sender: LineChatSender;
  /** id ของแอดมินที่ส่งข้อความนี้ null = ไม่ใช่แอดมินตอบ หรือแอดมินถูกลบไปแล้ว */
  sentByAdminId?: string | null;
  /** ชื่อแอดมินที่ส่ง (ชื่อ นามสกุล หรือ username ถ้าไม่มีชื่อ) จาก backend */
  sentByAdminName?: string | null;
  messageType: LineChatMessageType;
  text?: string | null;
  lineMessageId?: string | null;
  replyToken?: string | null;
  stickerPackageId?: string | null;
  stickerId?: string | null;
  stickerResourceType?: string | null;
  mediaUrl?: string | null;
  /** เฉพาะ FILE: ชื่อและขนาดไฟล์ (Messenger รู้ขนาดหลังดาวน์โหลดเสร็จ) */
  fileName?: string | null;
  fileSize?: number | null;
  postbackData?: string | null;
  sentStatus: string;
  createdAt: string;
};

/**
 * โหมดการตอบอัตโนมัติของบอทในหนึ่งห้องแชท
 * - auto:   บอทตอบเอง
 * - admin:  แอดมินเพิ่งตอบ บอทถูกพักไว้ชั่วคราวและกลับมาเองเมื่อครบเวลา
 * - paused: แอดมินสั่งพักบอทเอง
 * - done:   ปิดการสนทนา (status = done) AI ยังตอบอัตโนมัติ ลูกค้าทักมาใหม่จะกลับมา open เอง
 */
export type BotMode = "auto" | "admin" | "paused" | "done";

export type ResumeBotResponse = { status: string };

/** ผลของ admin-hold / pause-bot: ค่าใหม่ของห้อง เอาไปแก้ cache รายการห้องได้ทันที */
export type BotModeResponse = {
  status?: string;
  botMode: BotMode;
  botMuteUntil: string | null;
};
